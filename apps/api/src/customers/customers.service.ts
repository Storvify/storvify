import { InjectQueue } from '@nestjs/bullmq';
import { ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  adminActions,
  aiUsage,
  books,
  creditEntries,
  giftCards,
  isTester,
  orders,
  profiles,
  supportThreads,
  voices,
  type Db,
} from '@storvify/db';
import {
  ADMIN_PAGE_SIZE,
  bookPages,
  GiftCodeSchema,
  giftExpiresOn,
  giftTimeNow,
  giftToday,
  GIFT_TEST_VALID_MONTHS,
  GIFT_VALID_YEARS,
  QUEUES,
  actionsInArea,
  canDeleteForNarrator,
  canGrantCredit,
  canReportDeath,
  HANDOVER_ENABLED,
  stripeDashboardUrl,
  type AdminActionEntry,
  type AdminActionFilter,
  type AdminActionList,
  type AdminActionPeriod,
  type AdminCustomer,
  type AdminCustomerDetail,
  type AdminCustomerFilter,
  type AdminCustomerKind,
  type AdminCustomerList,
  type AdminGiftCard,
  type AdminGiftCardDetail,
  type AdminGiftCardFilter,
  type AdminGiftCardList,
  type AdminPerson,
  type AdminPurchase,
  type CancelGift,
  type GiftStatus,
  type GrantCredit,
  type IssueGift,
  type ResendGift,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, count, desc, eq, ilike, inArray, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm';
import { authUsersWithEmail as users } from '../db/auth-users';
import { creditBalances } from '../credits/credits';
import { purchaseRefunds, refundTotals } from '../refunds/refund-totals';
import { DB } from '../db/db.module';
import { assertDeliverOn, giftStatus, newCode, type PaidGift } from '../gifts/gifts.service';
import { sendDueGiftsNow } from '../gifts/send-now';
import { SupportThreadsService } from '../support/support-threads.service';
import { TesterAccessService } from './tester-access.service';

const iso = (date: Date | null) => date?.toISOString() ?? null;

// Søgetekst i ilike, så % og _ betyder sig selv.
const contains = (q: string) => `%${q.replace(/[\\%_]/g, '\\$&')}%`;

// "SV-1001", "sv1001" eller "1001".
export const orderNumber = (q: string) => {
  const match = /^(?:sv-?)?(\d{4,9})$/i.exec(q);
  return match ? Number(match[1]) : null;
};

// ---------------------------------------------------------------- Kunder

const paidOrders = sql`(select count(*) from ${orders} o where o.user_id = ${profiles.id} and o.paid_at is not null)`;
// Udstedte gavekort er ikke købt af nogen og tæller ikke som et køb.
const paidGifts = sql`(select count(*) from ${giftCards} g where g.purchaser_id = ${profiles.id} and g.paid_at is not null and g.issue_reason is null)`;

const customerColumns = {
  id: profiles.id,
  name: profiles.name,
  email: users.email,
  anonymous: sql<boolean>`coalesce(${users.isAnonymous}, false)`,
  tester: isTester(profiles.id),
  createdAt: profiles.createdAt,
  lastSignInAt: users.lastSignInAt,
  books: sql<number>`(select count(*) from ${books} b where b.creator_id = ${profiles.id} and b.deleted_at is null)::int`,
  purchases: sql<number>`(${paidOrders} + ${paidGifts})::int`,
  spent: sql<{ amount: number; currency: string }[]>`coalesce((
    select json_agg(json_build_object('amount', s.amount, 'currency', s.currency) order by s.currency)
    from (
      select x.currency, sum(x.amount)::int as amount
      from (
        select amount, currency from ${orders} where user_id = ${profiles.id} and paid_at is not null
        union all
        select amount, currency from ${giftCards}
        where purchaser_id = ${profiles.id} and paid_at is not null and issue_reason is null
      ) x
      where x.amount is not null and x.currency is not null
      group by x.currency
    ) s
  ), '[]'::json)`,
};

type CustomerRow = Omit<AdminCustomer, 'createdAt' | 'lastSignInAt' | 'credit'> & {
  createdAt: Date;
  lastSignInAt: Date | null;
};

function toCustomer(row: CustomerRow, credit: AdminCustomer['credit']): AdminCustomer {
  return {
    ...row,
    credit,
    createdAt: row.createdAt.toISOString(),
    lastSignInAt: iso(row.lastSignInAt),
  };
}

const kindWhere: Record<AdminCustomerKind, SQL> = {
  paid: sql`(${paidOrders} + ${paidGifts}) > 0`,
  gave: sql`${paidGifts} > 0`,
  redeemed: sql`exists (select 1 from ${giftCards} g where g.redeemed_by = ${profiles.id})`,
  contacted: sql`exists (select 1 from ${supportThreads} t where t.user_id = ${profiles.id})`,
  anonymous: sql`coalesce(${users.isAnonymous}, false)`,
  tester: isTester(profiles.id),
};

// Navn, mail, ordrenummer (købt af kunden) og gavekode (købt eller indløst af kunden).
function customerSearch(q: string): SQL | undefined {
  const number = orderNumber(q);
  const code = GiftCodeSchema.safeParse(q);
  return or(
    ilike(profiles.name, contains(q)),
    ilike(users.email, contains(q)),
    number === null
      ? undefined
      : sql`exists (select 1 from ${orders} o where o.user_id = ${profiles.id} and o.number = ${number})
          or exists (select 1 from ${giftCards} g where g.purchaser_id = ${profiles.id} and g.number = ${number})`,
    code.success
      ? sql`exists (select 1 from ${giftCards} g where g.code = ${code.data}
          and (g.purchaser_id = ${profiles.id} or g.redeemed_by = ${profiles.id}))`
      : undefined,
  );
}

// ---------------------------------------------------------------- Gavekort

const giftColumns = {
  gift: giftCards,
  purchaserName: sql<
    string | null
  >`(select name from ${profiles} where id = ${giftCards.purchaserId})`,
  purchaserEmail: sql<
    string | null
  >`(select email from auth.users where id = ${giftCards.purchaserId})`,
  redeemerName: sql<
    string | null
  >`(select name from ${profiles} where id = ${giftCards.redeemedBy})`,
  redeemerEmail: sql<
    string | null
  >`(select email from auth.users where id = ${giftCards.redeemedBy})`,
};

type GiftRow = {
  gift: typeof giftCards.$inferSelect;
  purchaserName: string | null;
  purchaserEmail: string | null;
  redeemerName: string | null;
  redeemerEmail: string | null;
};

function toAdminGift({ gift, ...people }: GiftRow): AdminGiftCard {
  const paid = gift as PaidGift;
  return {
    id: gift.id,
    code: gift.code,
    number: gift.number,
    source: gift.issueReason ? 'issued' : 'purchased',
    status: giftStatus(paid),
    recipientName: gift.recipientName,
    recipientEmail: gift.recipientEmail,
    fromName: gift.fromName,
    message: gift.message,
    delivery: gift.delivery,
    locale: gift.locale,
    extraPages: gift.extraPages,
    deliverOn: gift.deliverOn,
    deliverTime: gift.deliverTime.slice(0, 5),
    purchaser: gift.purchaserId
      ? { id: gift.purchaserId, name: people.purchaserName, email: people.purchaserEmail }
      : null,
    redeemedBy: gift.redeemedBy
      ? { id: gift.redeemedBy, name: people.redeemerName, email: people.redeemerEmail }
      : null,
    issueReason: gift.issueReason,
    amount: gift.amount,
    currency: gift.currency,
    paidAt: paid.paidAt.toISOString(),
    sentAt: iso(gift.sentAt),
    openedAt: iso(gift.openedAt),
    redeemedAt: iso(gift.redeemedAt),
    cancelledAt: iso(gift.cancelledAt),
    expiresOn: giftExpiresOn(paid.paidAt, gift.issueReason),
  };
}

// Samme regler som giftStatus, i SQL til filteret. Udløbet regnes i dansk dato.
// Et testgavekort gælder i måneder i stedet for år (giftExpiresOn).
const expired = sql`((${giftCards.paidAt} at time zone 'Europe/Copenhagen')::date
  + case when ${giftCards.issueReason} = 'test'
      then make_interval(months => ${GIFT_TEST_VALID_MONTHS}::int)
      else make_interval(years => ${GIFT_VALID_YEARS}::int) end)::date
  < (now() at time zone 'Europe/Copenhagen')::date`;
const live = and(isNull(giftCards.redeemedAt), isNull(giftCards.cancelledAt), sql`not ${expired}`);
const giftStatusWhere: Record<GiftStatus, SQL | undefined> = {
  redeemed: isNotNull(giftCards.redeemedAt),
  cancelled: and(isNull(giftCards.redeemedAt), isNotNull(giftCards.cancelledAt)),
  expired: and(isNull(giftCards.redeemedAt), isNull(giftCards.cancelledAt), expired),
  sent: and(live, or(eq(giftCards.delivery, 'print'), isNotNull(giftCards.sentAt))),
  scheduled: and(live, eq(giftCards.delivery, 'email'), isNull(giftCards.sentAt)),
};

function giftSearch(q: string): SQL | undefined {
  const number = orderNumber(q);
  const code = GiftCodeSchema.safeParse(q);
  return or(
    ilike(giftCards.recipientName, contains(q)),
    ilike(giftCards.recipientEmail, contains(q)),
    number === null ? undefined : eq(giftCards.number, number),
    code.success ? eq(giftCards.code, code.data) : undefined,
  );
}

// ---------------------------------------------------------------- Loggen

const actionColumns = {
  action: adminActions,
  staff: sql<string | null>`coalesce(
    (select name from ${profiles} where id = ${adminActions.staffId}),
    (select email from auth.users where id = ${adminActions.staffId}))`,
  customerName: sql<
    string | null
  >`(select name from ${profiles} where id = ${adminActions.customerId})`,
  customerEmail: sql<
    string | null
  >`(select email from auth.users where id = ${adminActions.customerId})`,
  threadNumber: sql<number | null>`case when ${adminActions.targetType} = 'support_thread'
    then (select number from ${supportThreads} where id = ${adminActions.targetId}) end`,
};

// "#1042" eller "1042".
const threadNumber = (q: string) => {
  const match = /^#?(\d{1,9})$/.exec(q);
  return match ? Number(match[1]) : null;
};

// Kundens navn eller mail, sagsnummer, gavekode og tekst i noten.
function actionSearch(q: string): SQL | undefined {
  const number = threadNumber(q);
  const code = GiftCodeSchema.safeParse(q);
  return or(
    sql`exists (select 1 from ${profiles} p where p.id = ${adminActions.customerId} and p.name ilike ${contains(q)})`,
    sql`exists (select 1 from auth.users u where u.id = ${adminActions.customerId} and u.email ilike ${contains(q)})`,
    ilike(adminActions.note, contains(q)),
    number === null
      ? undefined
      : and(
          eq(adminActions.targetType, 'support_thread'),
          sql`exists (select 1 from ${supportThreads} t where t.id = ${adminActions.targetId} and t.number = ${number})`,
        ),
    code.success
      ? and(
          eq(adminActions.targetType, 'gift_card'),
          sql`exists (select 1 from ${giftCards} g where g.id = ${adminActions.targetId} and g.code = ${code.data})`,
        )
      : undefined,
  );
}

const periodWhere: Record<AdminActionPeriod, SQL> = {
  // Fra midnat dansk tid.
  today: sql`${adminActions.createdAt} >= (date_trunc('day', now() at time zone 'Europe/Copenhagen') at time zone 'Europe/Copenhagen')`,
  week: sql`${adminActions.createdAt} >= now() - interval '7 days'`,
  month: sql`${adminActions.createdAt} >= now() - interval '30 days'`,
};

function toAction(row: {
  action: typeof adminActions.$inferSelect;
  staff: string | null;
  customerName: string | null;
  customerEmail: string | null;
  threadNumber: number | null;
}): AdminActionEntry {
  const { action } = row;
  return {
    id: action.id,
    action: action.action,
    targetType: action.targetType,
    targetId: action.targetId,
    reason: action.reason,
    note: action.note,
    staff: row.staff,
    customer: action.customerId
      ? { id: action.customerId, name: row.customerName, email: row.customerEmail }
      : null,
    threadNumber: row.threadNumber,
    createdAt: action.createdAt.toISOString(),
  };
}

/**
 * Kunder og gavekort i admin (#86). Kun for os (StaffGuard i controlleren).
 * Viser hvad kunden har hos os, aldrig hvad de har fortalt. Hver ændring står
 * i admin_actions med den af os, der lavede den, og en grund eller note.
 */
@Injectable()
export class CustomersService {
  private readonly logger = new Logger(CustomersService.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly threads: SupportThreadsService,
    @InjectQueue(QUEUES.gifts) private readonly giftsQueue: Queue,
    private readonly testerAccess: TesterAccessService,
  ) {}

  async list(filter: AdminCustomerFilter): Promise<AdminCustomerList> {
    const where = and(
      filter.q ? customerSearch(filter.q) : undefined,
      filter.kind ? kindWhere[filter.kind] : undefined,
    );
    const [rows, [total]] = await Promise.all([
      this.db
        .select(customerColumns)
        .from(profiles)
        .innerJoin(users, eq(users.id, profiles.id))
        .where(where)
        .orderBy(desc(profiles.createdAt))
        .limit(ADMIN_PAGE_SIZE)
        .offset(filter.offset),
      this.db
        .select({ count: count() })
        .from(profiles)
        .innerJoin(users, eq(users.id, profiles.id))
        .where(where),
    ]);
    const credit = await creditBalances(
      this.db,
      rows.map((row) => row.id),
    );
    return { items: rows.map((row) => toCustomer(row, credit.get(row.id) ?? [])), total: total?.count ?? 0 };
  }

  async detail(id: string, role?: unknown): Promise<AdminCustomerDetail> {
    const [row] = await this.db
      .select({
        ...customerColumns,
        locale: profiles.locale,
        providers: sql<
          string[]
        >`coalesce(array(select jsonb_array_elements_text(${users.rawAppMetaData} -> 'providers')), '{}')`,
        storyConsentAt: profiles.storyConsentAt,
        analyticsConsentAt: profiles.analyticsConsentAt,
        analyticsConsentVersion: profiles.analyticsConsentVersion,
        closedAt: profiles.closedAt,
      })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.id))
      .where(eq(profiles.id, id));
    if (!row) throw new NotFoundException();
    const {
      locale,
      providers,
      storyConsentAt,
      analyticsConsentAt,
      analyticsConsentVersion,
      closedAt,
      ...customer
    } = row;

    const [[voice], bookRows, purchases, given, redeemed, threads, actions, credit] = await Promise.all([
      this.db.select().from(voices).where(eq(voices.userId, id)),
      this.books(id, role, closedAt),
      this.purchases(id),
      this.giftRows(and(eq(giftCards.purchaserId, id), isNotNull(giftCards.paidAt))),
      this.giftRows(eq(giftCards.redeemedBy, id)),
      this.threads.forCustomer(id),
      this.actionRows(eq(adminActions.customerId, id)),
      creditBalances(this.db, [id]),
    ]);

    return {
      customer: { ...toCustomer(customer, credit.get(id) ?? []), locale, providers },
      consents: {
        story: iso(storyConsentAt),
        voice: voice
          ? {
              at: voice.consentAt.toISOString(),
              version: voice.consentVersion,
              hasSample: voice.samplePath !== null,
            }
          : null,
        analytics: analyticsConsentAt
          ? { at: analyticsConsentAt.toISOString(), version: analyticsConsentVersion }
          : null,
      },
      books: bookRows,
      purchases,
      gifts: { given, redeemed },
      threads,
      actions,
      canGrantCredit: canGrantCredit(role),
      canCloseAfterDeath: HANDOVER_ENABLED && canReportDeath(role) && closedAt === null,
    };
  }

  // Kredit direkte på kontoen uden gavekort og mail (docs/DOMAIN.md,
  // "Kredit"). Kun en superadmin. Gælder som et udstedt gavekort med samme
  // grund: 3 år, en test 3 måneder. Beløbet står i loggens note.
  async grantCredit(staffId: string, role: unknown, customerId: string, input: GrantCredit): Promise<AdminCustomerDetail> {
    if (!canGrantCredit(role)) throw new ForbiddenException('Only a superadmin can grant credit');
    const [customer] = await this.db.select({ id: profiles.id }).from(profiles).where(eq(profiles.id, customerId));
    if (!customer) throw new NotFoundException('Unknown customer');
    const now = new Date();
    await this.db.transaction(async (tx) => {
      await tx.insert(creditEntries).values({
        userId: customerId,
        amount: input.amount * 100,
        currency: 'dkk',
        expiresOn: giftExpiresOn(now, input.reason),
      });
      await tx.insert(adminActions).values({
        staffId,
        customerId,
        action: 'credit_granted',
        targetType: 'customer',
        targetId: customerId,
        reason: input.reason,
        note: [`${input.amount} kr.`, input.note].filter(Boolean).join(' · '),
      });
    });
    return this.detail(customerId, role);
  }

  // Kundens egne bøger, også slettede. Kun status og tal, aldrig indhold.
  private async books(userId: string, role: unknown, closedAt: Date | null): Promise<AdminCustomerDetail['books']> {
    // ${books}.id og ikke ${books.id}: uden join skriver Drizzle kolonnen uden
    // tabelnavn, og så peger "id" på underforespørgslens egen tabel.
    const rows = await this.db
      .select({
        book: books,
        byGift: sql<boolean>`exists (select 1 from ${giftCards} g where g.book_id = ${books}.id)`,
        aiCost: sql<string>`coalesce((select sum(u.cost) from ${aiUsage} u where u.book_id = ${books}.id), 0)`,
      })
      .from(books)
      .where(eq(books.creatorId, userId))
      .orderBy(desc(books.createdAt));
    return rows.map(({ book, byGift, aiCost }) => ({
      id: book.id,
      title: book.title,
      template: book.template,
      status: book.status,
      paidBy: byGift ? 'gift' : book.paidAt ? 'purchase' : null,
      pages: bookPages(book.template, book.extraPages),
      extraPages: book.extraPages,
      aiCost: Number(aiCost),
      // generation_jobs skrives aldrig. Feltet sendes tomt, til gamle admin-bundles
      // er væk, og fjernes sammen med tabellen (M10, #108).
      failedJob: null,
      createdAt: book.createdAt.toISOString(),
      deletedAt: iso(book.deletedAt),
      // Også når ejeren har lukket sin konto, for den kan åbnes igen, og så kommer bogen tilbage.
      canDeleteForNarrator:
        canDeleteForNarrator(role) &&
        book.handedOverAt !== null &&
        (book.deletedAt === null || book.deletedAt.getTime() === closedAt?.getTime()),
    }));
  }

  // Betalte køb: bøger og købte gavekort, nyeste først.
  private async purchases(userId: string): Promise<AdminPurchase[]> {
    const [bookRows, giftRows] = await Promise.all([
      this.db
        .select({ order: orders, title: books.title })
        .from(orders)
        .leftJoin(books, eq(books.id, orders.bookId))
        .where(and(eq(orders.userId, userId), isNotNull(orders.paidAt))),
      this.db
        .select()
        .from(giftCards)
        .where(
          and(
            eq(giftCards.purchaserId, userId),
            isNotNull(giftCards.paidAt),
            isNull(giftCards.issueReason),
          ),
        ),
    ]);
    const common = (row: typeof orders.$inferSelect | typeof giftCards.$inferSelect) => ({
      id: row.id,
      number: row.number,
      paidAt: row.paidAt!.toISOString(),
      amount: row.amount,
      currency: row.currency,
      paymentMethod: row.paymentMethod,
      receiptUrl: row.receiptUrl,
      stripeUrl: stripeDashboardUrl(row.stripeSessionId),
    });
    const [bookRefunds, giftRefunds] = await Promise.all([
      refundTotals(this.db, 'book', bookRows.map(({ order }) => order.id)),
      refundTotals(this.db, 'gift', giftRows.map((gift) => gift.id)),
    ]);
    return [
      ...bookRows.map(({ order, title }): AdminPurchase => {
        // Et køb i mobilappen har en betaling og ingen Checkout-session.
        const stripeId = order.stripeSessionId ?? order.stripePaymentIntentId;
        return {
          ...common(order),
          kind: 'book',
          title: title ?? '',
          stripeUrl: stripeDashboardUrl(stripeId),
          refunds: purchaseRefunds(bookRefunds.get(order.id), stripeId ? order.amount : null, null),
        };
      }),
      ...giftRows.map((gift): AdminPurchase => ({
        ...common(gift),
        kind: 'gift',
        title: gift.recipientName,
        // Et indløst gavekort kan ikke refunderes (docs/DOMAIN.md, "Refusion").
        refunds: purchaseRefunds(
          giftRefunds.get(gift.id),
          gift.stripeSessionId ? gift.amount : null,
          gift.redeemedAt ? 'redeemed' : null,
        ),
      })),
    ].sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  }

  private async giftRows(where: SQL | undefined): Promise<AdminGiftCard[]> {
    const rows = await this.db
      .select(giftColumns)
      .from(giftCards)
      .where(where)
      .orderBy(desc(giftCards.paidAt));
    return rows.map(toAdminGift);
  }

  private async actionRows(where: SQL | undefined, offset = 0): Promise<AdminActionEntry[]> {
    const rows = await this.db
      .select(actionColumns)
      .from(adminActions)
      .where(where)
      .orderBy(desc(adminActions.createdAt))
      .limit(ADMIN_PAGE_SIZE)
      .offset(offset);
    return rows.map(toAction);
  }

  async actions(filter: AdminActionFilter): Promise<AdminActionList> {
    const where = and(
      filter.q ? actionSearch(filter.q) : undefined,
      filter.area ? inArray(adminActions.action, actionsInArea(filter.area)) : undefined,
      filter.action ? eq(adminActions.action, filter.action) : undefined,
      filter.staff ? eq(adminActions.staffId, filter.staff) : undefined,
      filter.period ? periodWhere[filter.period] : undefined,
    );
    const [items, [total], staff] = await Promise.all([
      this.actionRows(where, filter.offset),
      this.db.select({ count: count() }).from(adminActions).where(where),
      this.db
        .selectDistinct({
          id: users.id,
          name: profiles.name,
          email: users.email,
        })
        .from(adminActions)
        .innerJoin(users, eq(users.id, adminActions.staffId))
        .leftJoin(profiles, eq(profiles.id, adminActions.staffId)),
    ]);
    const label = (person: AdminPerson) => person.name ?? person.email ?? '';
    return {
      items,
      total: total?.count ?? 0,
      staff: staff.sort((a, b) => label(a).localeCompare(label(b))),
    };
  }

  async giftCards(filter: AdminGiftCardFilter): Promise<AdminGiftCardList> {
    const where = and(
      isNotNull(giftCards.paidAt),
      filter.q ? giftSearch(filter.q) : undefined,
      filter.status ? giftStatusWhere[filter.status] : undefined,
      filter.source === 'issued' ? isNotNull(giftCards.issueReason) : undefined,
      filter.source === 'purchased' ? isNull(giftCards.issueReason) : undefined,
    );
    const [rows, [total]] = await Promise.all([
      this.db
        .select(giftColumns)
        .from(giftCards)
        .where(where)
        .orderBy(desc(giftCards.paidAt))
        .limit(ADMIN_PAGE_SIZE)
        .offset(filter.offset),
      this.db.select({ count: count() }).from(giftCards).where(where),
    ]);
    return { items: rows.map(toAdminGift), total: total?.count ?? 0 };
  }

  async giftCard(id: string): Promise<AdminGiftCardDetail> {
    const [row] = await this.db
      .select(giftColumns)
      .from(giftCards)
      .where(and(eq(giftCards.id, id), isNotNull(giftCards.paidAt)));
    if (!row) throw new NotFoundException();
    const [actions, issuedTo] = await Promise.all([
      this.actionRows(eq(adminActions.targetId, id)),
      row.gift.issueReason ? this.issuedTo(this.db, id) : null,
    ]);
    return { ...toAdminGift(row), actions, issuedTo: await this.person(issuedTo) };
  }

  private async person(id: string | null): Promise<AdminPerson | null> {
    if (!id) return null;
    const [row] = await this.db
      .select({ id: profiles.id, name: profiles.name, email: users.email })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.id))
      .where(eq(profiles.id, id));
    return row ?? null;
  }

  // Et gavekort uden betaling. Det sendes med det samme eller på det planlagte
  // tidspunkt og gælder i tre år som et købt.
  async issue(staffId: string, input: IssueGift): Promise<AdminGiftCardDetail> {
    if (input.schedule) assertDeliverOn(input.schedule.deliverOn);
    if (input.customerId) {
      const [customer] = await this.db
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.id, input.customerId));
      if (!customer) throw new NotFoundException('Unknown customer');
    }
    const now = new Date();
    const id = await this.db.transaction(async (tx) => {
      const [gift] = await tx
        .insert(giftCards)
        .values({
          code: newCode(),
          paidAt: now,
          recipientName: input.recipientName,
          recipientEmail: input.delivery === 'email' ? input.recipientEmail : null,
          fromName: input.fromName,
          message: input.message || null,
          locale: input.locale,
          deliverOn: input.schedule?.deliverOn ?? giftToday(now),
          deliverTime: input.schedule?.deliverTime ?? giftTimeNow(now),
          delivery: input.delivery,
          extraPages: input.extraPages,
          issuedBy: staffId,
          issueReason: input.reason,
        })
        .returning({ id: giftCards.id });
      await tx.insert(adminActions).values({
        staffId,
        customerId: input.customerId,
        action: 'gift_issued',
        targetType: 'gift_card',
        targetId: gift!.id,
        reason: input.reason,
        note: input.note || null,
      });
      return gift!.id;
    });
    // En testperson skal kunne komme gennem Cloudflare Access, før mailen sendes.
    if (input.reason === 'test' && input.recipientEmail) {
      await this.testerAccess.allow(input.recipientEmail);
    }
    sendDueGiftsNow(this.giftsQueue, this.logger);
    return this.giftCard(id);
  }

  // Sender mailen igen med det samme, evt. til en rettet mail. En print-gave
  // bliver til en mail-gave.
  async resend(staffId: string, id: string, input: ResendGift): Promise<AdminGiftCardDetail> {
    const gift = await this.change(staffId, id, 'gift_resent', input.note, () => {
      const now = new Date();
      return {
        recipientEmail: input.recipientEmail,
        delivery: 'email' as const,
        sentAt: null,
        deliverOn: giftToday(now),
        deliverTime: giftTimeNow(now),
      };
    });
    if (gift.issueReason === 'test') await this.testerAccess.allow(input.recipientEmail);
    sendDueGiftsNow(this.giftsQueue, this.logger);
    return this.giftCard(id);
  }

  async cancel(staffId: string, id: string, input: CancelGift): Promise<AdminGiftCardDetail> {
    const gift = await this.change(staffId, id, 'gift_cancelled', input.note, () => ({
      cancelledAt: new Date(),
    }));
    if (gift.issueReason === 'test' && gift.recipientEmail) {
      await this.testerAccess.revoke(gift.recipientEmail);
    }
    return this.giftCard(id);
  }

  // Ændrer et gavekort, der hverken er indløst, annulleret eller udløbet, og
  // logger det. Ellers 409. Giver gavekortet tilbage, som det var før.
  private async change(
    staffId: string,
    id: string,
    action: 'gift_resent' | 'gift_cancelled',
    note: string,
    values: () => Partial<typeof giftCards.$inferInsert>,
  ): Promise<typeof giftCards.$inferSelect> {
    const [gift] = await this.db
      .select()
      .from(giftCards)
      .where(and(eq(giftCards.id, id), isNotNull(giftCards.paidAt)));
    if (!gift) throw new NotFoundException();
    if (giftStatus(gift as PaidGift) === 'expired')
      throw new ConflictException('The gift has expired');
    await this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(giftCards)
        .set(values())
        .where(
          and(eq(giftCards.id, id), isNull(giftCards.redeemedAt), isNull(giftCards.cancelledAt)),
        )
        .returning({ id: giftCards.id });
      if (!updated) throw new ConflictException('The gift is already redeemed or cancelled');
      await tx.insert(adminActions).values({
        staffId,
        customerId: gift.purchaserId ?? (await this.issuedTo(tx, id)),
        action,
        targetType: 'gift_card',
        targetId: id,
        note,
      });
    });
    return gift;
  }

  // Kunden, et udstedt gavekort blev givet til.
  private async issuedTo(tx: Pick<Db, 'select'>, giftId: string): Promise<string | null> {
    const [row] = await tx
      .select({ customerId: adminActions.customerId })
      .from(adminActions)
      .where(and(eq(adminActions.targetId, giftId), eq(adminActions.action, 'gift_issued')));
    return row?.customerId ?? null;
  }
}
