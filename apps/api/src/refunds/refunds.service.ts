import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { adminActions, books, giftCards, isUniqueViolation, orders, profiles, refunds, type Db, type Tx } from '@storvify/db';
import {
  ADMIN_PAGE_SIZE,
  canApproveRefunds,
  COUNTED_REFUND_STATUSES,
  type Refund,
  type RefundFilter,
  type RefundList,
  type RefundReason,
  type RefundStatus,
  type RefundTarget,
  type RejectRefund,
  type RequestRefund,
} from '@storvify/shared';
import { and, count, desc, eq, gt, inArray, isNull, ne, sql, type SQL } from 'drizzle-orm';
import type Stripe from 'stripe';
import { z } from 'zod';
import { releaseCredit } from '../credits/credits';
import { DB } from '../db/db.module';
import { queueRefund } from '../store-reports/store-reports';
import { STRIPE } from '../stripe/stripe.module';

type Exec = Db | Tx;
type RefundRow = typeof refunds.$inferSelect;

/** Det købte, en refusion hører til. */
type Purchase = {
  target: RefundTarget;
  customerId: string | null;
  amount: number;
  currency: string;
  // Checkout-sessionen fra web eller betalingen fra mobilappen.
  sessionId: string | null;
  paymentIntentId: string | null;
  // Kun bøger: bogen og hvornår ordren blev betalt.
  bookId: string | null;
  paidAt: Date;
  // Kun gavekort: indløst eller annulleret.
  redeemedAt: Date | null;
  cancelledAt: Date | null;
};

// Stripes egne grunde. Resten står i vores note.
const STRIPE_REASON: Partial<Record<RefundReason, Stripe.RefundCreateParams.Reason>> = { duplicate: 'duplicate' };

// Stripes status oversat til vores. Alt, der ikke er afgjort, venter.
function statusOf(refund: Stripe.Refund): RefundStatus {
  if (refund.status === 'succeeded') return 'succeeded';
  if (refund.status === 'failed' || refund.status === 'canceled') return 'failed';
  return 'pending';
}

// Navnet på den af os, der anmodede eller besluttede, ellers mailen.
const staffName = (column: SQL | typeof refunds.requestedBy) =>
  sql<string | null>`coalesce(
    (select name from ${profiles} where id = ${column}),
    (select email from auth.users where id = ${column}))`;

/**
 * Refusion af køb (docs/DOMAIN.md, "Refusion", #86). En fra staff anmoder med
 * beløb, grund og note; en superadmin godkender eller afviser. En superadmins
 * egen anmodning godkendes med det samme. Først ved godkendelsen beder api'en
 * Stripe sende pengene, og webhooken afgør, om de er sendt. Følgerne af en
 * fuld refusion (bogen låses, kreditten gives tilbage, gavekortet annulleres)
 * sker idempotent, så en gentaget hændelse fra Stripe ikke gør noget to gange.
 */
@Injectable()
export class RefundsService {
  private readonly logger = new Logger(RefundsService.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(STRIPE) private readonly stripe: Stripe,
  ) {}

  // ------------------------------------------------------------ Admin

  async list(role: unknown, filter: RefundFilter): Promise<RefundList> {
    const where = filter.status ? eq(refunds.status, filter.status) : undefined;
    const [rows, [total], [waiting]] = await Promise.all([
      this.rows(where, filter.offset),
      this.db.select({ count: count() }).from(refunds).where(where),
      this.db.select({ count: count() }).from(refunds).where(eq(refunds.status, 'requested')),
    ]);
    return {
      items: rows,
      total: total?.count ?? 0,
      waiting: waiting?.count ?? 0,
      canApprove: canApproveRefunds(role),
    };
  }

  async get(id: string): Promise<Refund> {
    const [row] = await this.rows(eq(refunds.id, id));
    if (!row) throw new NotFoundException();
    return row;
  }

  // Anmodningen gemmes og logges. Er det en superadmin, godkendes den straks.
  async request(staffId: string, role: unknown, input: RequestRefund): Promise<Refund> {
    const id = await this.db.transaction(async (tx) => {
      const purchase = await this.purchase(tx, input.target);
      assertRefundable(purchase);
      const remaining = purchase.amount - (await this.counted(tx, input.target));
      if (input.amount > remaining) throw new BadRequestException('The amount is more than can be refunded');
      const [row] = await tx
        .insert(refunds)
        .values({
          ...targetColumns(input.target),
          amount: input.amount,
          currency: purchase.currency,
          reason: input.reason,
          note: input.note,
          status: 'requested',
          requestedBy: staffId,
        })
        .returning({ id: refunds.id })
        .catch((error: unknown) => {
          if (isUniqueViolation(error)) throw new ConflictException('A refund is already open for this purchase');
          throw error;
        });
      await this.log(tx, staffId, purchase.customerId, 'refund_requested', row!.id, input.note);
      return row!.id;
    });
    if (canApproveRefunds(role)) return this.approve(staffId, role, id);
    return this.get(id);
  }

  // Godkender og beder Stripe sende pengene. Fejler kaldet, står refusionen
  // som fejlet med Stripes forklaring; den kan så anmodes igen.
  async approve(staffId: string, role: unknown, id: string): Promise<Refund> {
    if (!canApproveRefunds(role)) throw new ForbiddenException('Only a superadmin can approve refunds');
    const { row, purchase, cancelledGift } = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(refunds)
        .set({ status: 'pending', decidedBy: staffId, decidedAt: new Date() })
        .where(and(eq(refunds.id, id), eq(refunds.status, 'requested')))
        .returning();
      if (!row) throw new ConflictException('The refund is not waiting for approval');
      const target = targetOf(row);
      const purchase = await this.purchase(tx, target);
      assertRefundable(purchase);
      // Rækken tæller nu selv med (pending).
      const counted = await this.counted(tx, target);
      if (counted > purchase.amount) throw new BadRequestException('The amount is more than can be refunded');
      // Et gavekort, der refunderes helt, annulleres nu, så det ikke kan nå at
      // blive indløst, mens Stripe sender pengene.
      let cancelledGift = false;
      if (target.kind === 'gift' && counted === purchase.amount) {
        const [cancelled] = await tx
          .update(giftCards)
          .set({ cancelledAt: new Date() })
          .where(and(eq(giftCards.id, target.id), isNull(giftCards.redeemedAt), isNull(giftCards.cancelledAt)))
          .returning({ id: giftCards.id });
        cancelledGift = cancelled !== undefined;
      }
      await this.log(tx, staffId, purchase.customerId, 'refund_approved', id, null);
      return { row, purchase, cancelledGift };
    });

    try {
      const paymentIntent = purchase.paymentIntentId ?? (await this.paymentIntent(purchase.sessionId!));
      const refund = await this.stripe.refunds.create(
        {
          payment_intent: paymentIntent,
          amount: row.amount,
          reason: STRIPE_REASON[row.reason] ?? 'requested_by_customer',
          metadata: { refundId: id },
        },
        // Samme nøgle ved et nyt forsøg, så Stripe aldrig sender pengene to gange.
        { idempotencyKey: `refund_${id}` },
      );
      await this.sync(refund);
    } catch (error) {
      this.logger.error(`Refusion ${id} kunne ikke sendes til Stripe: ${String(error)}`);
      await this.db.transaction(async (tx) => {
        const [failed] = await tx
          .update(refunds)
          .set({ status: 'failed', failureReason: errorMessage(error) })
          .where(and(eq(refunds.id, id), eq(refunds.status, 'pending'), isNull(refunds.stripeRefundId)))
          .returning();
        if (failed && cancelledGift) await this.restoreGift(tx, failed);
      });
    }
    return this.get(id);
  }

  async reject(staffId: string, role: unknown, id: string, input: RejectRefund): Promise<Refund> {
    if (!canApproveRefunds(role)) throw new ForbiddenException('Only a superadmin can reject refunds');
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(refunds)
        .set({ status: 'rejected', decidedBy: staffId, decidedAt: new Date(), decisionNote: input.note })
        .where(and(eq(refunds.id, id), eq(refunds.status, 'requested')))
        .returning();
      if (!row) throw new ConflictException('The refund is not waiting for approval');
      const purchase = await this.purchase(tx, targetOf(row));
      await this.log(tx, staffId, purchase.customerId, 'refund_rejected', id, input.note);
    });
    return this.get(id);
  }

  // ------------------------------------------------------------ Webhooken

  /** Hændelserne fra Stripe, der handler om refusioner. Andre ignoreres. */
  async webhook(event: Stripe.Event): Promise<boolean> {
    if (event.type === 'refund.created' || event.type === 'refund.updated' || event.type === 'refund.failed') {
      await this.sync(event.data.object);
      return true;
    }
    if (event.type === 'charge.refunded') {
      const list = await this.stripe.refunds.list({ charge: event.data.object.id, limit: 100 });
      for (const refund of list.data) await this.sync(refund);
      return true;
    }
    return false;
  }

  /**
   * Retter refusionen til Stripes status. Idempotent: følgerne af en
   * gennemført refusion sker kun, når status skifter til succeeded. En
   * gennemført refusion forlades aldrig, selv hvis hændelserne kommer i
   * forkert rækkefølge.
   */
  async sync(refund: Stripe.Refund): Promise<void> {
    const row = (await this.byStripe(refund)) ?? (await this.fromDashboard(refund));
    if (!row) return;
    const status = statusOf(refund);
    await this.db.transaction(async (tx) => {
      const [changed] = await tx
        .update(refunds)
        .set({
          status,
          stripeRefundId: refund.id,
          failureReason: status === 'failed' ? (refund.failure_reason ?? refund.status) : null,
          succeededAt: status === 'succeeded' ? new Date() : null,
        })
        .where(and(eq(refunds.id, row.id), ne(refunds.status, 'succeeded'), ne(refunds.status, status)))
        .returning();
      if (!changed) return;
      if (status === 'succeeded') {
        await queueRefund(tx, changed);
        await this.afterSucceeded(tx, changed);
      }
      if (status === 'failed') await this.restoreGift(tx, changed);
    });
  }

  // Rækken, Stripe-refusionen hører til: på Stripes id eller vores id i metadata.
  private async byStripe(refund: Stripe.Refund): Promise<RefundRow | null> {
    const [byId] = await this.db.select().from(refunds).where(eq(refunds.stripeRefundId, refund.id));
    if (byId) return byId;
    const ours = z.uuid().safeParse(refund.metadata?.refundId);
    if (!ours.success) return null;
    const [byMeta] = await this.db.select().from(refunds).where(eq(refunds.id, ours.data));
    return byMeta ?? null;
  }

  // En refusion lavet direkte i Stripe-dashboardet: den gemmes, så admin og
  // kunden ser den, og følgerne sker som ved en godkendt.
  private async fromDashboard(refund: Stripe.Refund): Promise<RefundRow | null> {
    const intent = typeof refund.payment_intent === 'string' ? refund.payment_intent : refund.payment_intent?.id;
    if (!intent) return null;
    // Et køb i mobilappen kendes på betalingen, et køb på web på Checkout-sessionen.
    let [order] = await this.db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.stripePaymentIntentId, intent));
    let gift: { id: string } | undefined;
    if (!order) {
      const sessions = await this.stripe.checkout.sessions.list({ payment_intent: intent, limit: 1 });
      const sessionId = sessions.data[0]?.id;
      if (!sessionId) {
        this.logger.warn(`Refusion ${refund.id} hører ikke til et køb hos os`);
        return null;
      }
      [order] = await this.db.select({ id: orders.id }).from(orders).where(eq(orders.stripeSessionId, sessionId));
      if (!order) {
        [gift] = await this.db.select({ id: giftCards.id }).from(giftCards).where(eq(giftCards.stripeSessionId, sessionId));
      }
    }
    if (!order && !gift) return null;
    await this.db
      .insert(refunds)
      .values({
        orderId: order?.id ?? null,
        giftCardId: gift?.id ?? null,
        amount: refund.amount,
        currency: refund.currency,
        reason: 'other',
        note: 'Refunderet i Stripe-dashboardet',
        // Status sættes af sync bagefter, så følgerne sker der.
        status: 'pending',
        stripeRefundId: refund.id,
      })
      .onConflictDoNothing();
    const [row] = await this.db.select().from(refunds).where(eq(refunds.stripeRefundId, refund.id));
    return row ?? null;
  }

  // Er hele købet refunderet, låses bogen igen, og kreditten, der betalte en
  // del af den, gives tilbage. Et gavekort annulleres, hvis det ikke er indløst.
  private async afterSucceeded(tx: Tx, row: RefundRow): Promise<void> {
    const target = targetOf(row);
    const purchase = await this.purchase(tx, target);
    const [done] = await tx
      .select({ sum: sql<number>`coalesce(sum(${refunds.amount}), 0)::int` })
      .from(refunds)
      .where(and(targetWhere(target), eq(refunds.status, 'succeeded')));
    if ((done?.sum ?? 0) < purchase.amount) return;

    if (target.kind === 'book') {
      // Kun hvis ordren er bogens nyeste betalte køb; ellers er bogen købt igen.
      // Er bogen slettet helt, er der intet at låse.
      if (purchase.bookId) {
        const newer = tx
          .select({ id: orders.id })
          .from(orders)
          .where(and(eq(orders.bookId, purchase.bookId), gt(orders.paidAt, purchase.paidAt)));
        await tx
          .update(books)
          .set({ paidAt: null })
          .where(and(eq(books.id, purchase.bookId), sql`not exists (${newer})`));
        this.logger.log(`Bog ${purchase.bookId} er refunderet og låst igen`);
      }
      await releaseCredit(tx, target.id);
      return;
    }
    const [cancelled] = await tx
      .update(giftCards)
      .set({ cancelledAt: new Date() })
      .where(and(eq(giftCards.id, target.id), isNull(giftCards.redeemedAt), isNull(giftCards.cancelledAt)))
      .returning({ id: giftCards.id });
    if (!cancelled && purchase.redeemedAt) {
      this.logger.warn(`Gavekort ${target.id} er refunderet i Stripe, men allerede indløst`);
    }
  }

  // Et gavekort, der blev annulleret ved godkendelsen, gælder igen, når
  // refusionen fejler, medmindre en af os har annulleret det for sig.
  private async restoreGift(tx: Tx, row: RefundRow): Promise<void> {
    if (!row.giftCardId) return;
    const [manual] = await tx
      .select({ id: adminActions.id })
      .from(adminActions)
      .where(and(eq(adminActions.targetId, row.giftCardId), eq(adminActions.action, 'gift_cancelled')));
    if (manual) return;
    const others = await this.counted(tx, { kind: 'gift', id: row.giftCardId });
    if (others > 0) return;
    await tx
      .update(giftCards)
      .set({ cancelledAt: null })
      .where(and(eq(giftCards.id, row.giftCardId), isNull(giftCards.redeemedAt)));
  }

  // ------------------------------------------------------------ Hjælpere

  private async purchase(tx: Exec, target: RefundTarget): Promise<Purchase> {
    if (target.kind === 'book') {
      const [order] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.id, target.id), sql`${orders.paidAt} is not null`));
      if (!order) throw new NotFoundException('Unknown purchase');
      return {
        target,
        customerId: order.userId,
        amount: order.amount ?? 0,
        currency: order.currency ?? 'dkk',
        sessionId: order.stripeSessionId,
        paymentIntentId: order.stripePaymentIntentId,
        bookId: order.bookId,
        paidAt: order.paidAt!,
        redeemedAt: null,
        cancelledAt: null,
      };
    }
    // Kun købte gavekort; et udstedt har ingen betaling at refundere.
    const [gift] = await tx
      .select()
      .from(giftCards)
      .where(and(eq(giftCards.id, target.id), sql`${giftCards.paidAt} is not null`, isNull(giftCards.issueReason)));
    if (!gift) throw new NotFoundException('Unknown purchase');
    return {
      target,
      customerId: gift.purchaserId,
      amount: gift.amount ?? 0,
      currency: gift.currency ?? 'dkk',
      sessionId: gift.stripeSessionId,
      paymentIntentId: null,
      bookId: null,
      paidAt: gift.paidAt!,
      redeemedAt: gift.redeemedAt,
      cancelledAt: gift.cancelledAt,
    };
  }

  // Det, der allerede er refunderet eller sendt til Stripe for købet.
  private async counted(tx: Exec, target: RefundTarget): Promise<number> {
    const [row] = await tx
      .select({ sum: sql<number>`coalesce(sum(${refunds.amount}), 0)::int` })
      .from(refunds)
      .where(and(targetWhere(target), inArray(refunds.status, [...COUNTED_REFUND_STATUSES])));
    return row?.sum ?? 0;
  }

  private async paymentIntent(sessionId: string): Promise<string> {
    const session = await this.stripe.checkout.sessions.retrieve(sessionId);
    const intent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
    if (!intent) throw new Error(`Checkout-session ${sessionId} har ingen betaling`);
    return intent;
  }

  private async log(
    tx: Tx,
    staffId: string,
    customerId: string | null,
    action: 'refund_requested' | 'refund_approved' | 'refund_rejected',
    refundId: string,
    note: string | null,
  ): Promise<void> {
    await tx.insert(adminActions).values({ staffId, customerId, action, targetType: 'refund', targetId: refundId, note });
  }

  private async rows(where: SQL | undefined, offset = 0): Promise<Refund[]> {
    const rows = await this.db
      .select({
        refund: refunds,
        orderNumber: orders.number,
        orderAmount: orders.amount,
        bookTitle: books.title,
        orderUser: orders.userId,
        giftNumber: giftCards.number,
        giftAmount: giftCards.amount,
        giftRecipient: giftCards.recipientName,
        giftPurchaser: giftCards.purchaserId,
        customerName: sql<string | null>`(select name from ${profiles} where id = coalesce(${orders.userId}, ${giftCards.purchaserId}))`,
        customerEmail: sql<string | null>`(select email from auth.users where id = coalesce(${orders.userId}, ${giftCards.purchaserId}))`,
        requestedBy: staffName(refunds.requestedBy),
        decidedBy: staffName(sql`${refunds.decidedBy}`),
        counted: sql<number>`(select coalesce(sum(r.amount), 0)::int from ${refunds} r
          where (r.order_id = ${refunds.orderId} or r.gift_card_id = ${refunds.giftCardId})
          and r.status in ('pending', 'succeeded') and r.created_at <= ${refunds.createdAt})`,
      })
      .from(refunds)
      .leftJoin(orders, eq(orders.id, refunds.orderId))
      .leftJoin(books, eq(books.id, orders.bookId))
      .leftJoin(giftCards, eq(giftCards.id, refunds.giftCardId))
      .where(where)
      .orderBy(desc(refunds.createdAt))
      .limit(ADMIN_PAGE_SIZE)
      .offset(offset);
    return rows.map((row): Refund => {
      const { refund } = row;
      const paid = (refund.orderId ? row.orderAmount : row.giftAmount) ?? 0;
      const customerId = row.orderUser ?? row.giftPurchaser;
      // En anmodning, der venter, tæller ikke selv med i counted.
      const before = row.counted - (['pending', 'succeeded'].includes(refund.status) ? refund.amount : 0);
      return {
        id: refund.id,
        target: targetOf(refund),
        number: (refund.orderId ? row.orderNumber : row.giftNumber) ?? 0,
        title: (refund.orderId ? row.bookTitle : row.giftRecipient) ?? '',
        customer: customerId ? { id: customerId, name: row.customerName, email: row.customerEmail } : null,
        amount: refund.amount,
        currency: refund.currency,
        paid,
        full: before + refund.amount >= paid,
        reason: refund.reason,
        note: refund.note,
        status: refund.status,
        requestedBy: row.requestedBy,
        decidedBy: refund.decidedBy ? row.decidedBy : null,
        decisionNote: refund.decisionNote,
        failureReason: refund.failureReason,
        createdAt: refund.createdAt.toISOString(),
        decidedAt: refund.decidedAt?.toISOString() ?? null,
        succeededAt: refund.succeededAt?.toISOString() ?? null,
      };
    });
  }
}

// Et køb uden kortbetaling (betalt med kredit) og et indløst gavekort kan
// ikke refunderes (docs/DOMAIN.md, "Refusion").
function assertRefundable(purchase: Purchase): void {
  if ((!purchase.sessionId && !purchase.paymentIntentId) || purchase.amount <= 0) {
    throw new ConflictException('The purchase has no card payment');
  }
  if (purchase.redeemedAt) throw new ConflictException('The gift card is already redeemed');
}

const targetOf = (row: Pick<RefundRow, 'orderId' | 'giftCardId'>): RefundTarget =>
  row.orderId ? { kind: 'book', id: row.orderId } : { kind: 'gift', id: row.giftCardId! };

const targetColumns = (target: RefundTarget) =>
  target.kind === 'book' ? { orderId: target.id } : { giftCardId: target.id };

const targetWhere = (target: RefundTarget) =>
  target.kind === 'book' ? eq(refunds.orderId, target.id) : eq(refunds.giftCardId, target.id);

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error)).slice(0, 500);
