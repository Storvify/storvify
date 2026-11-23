import { Inject, Injectable } from '@nestjs/common';
import { books, giftCards, orders, profiles, type Db } from '@storvify/db';
import {
  ADMIN_METRICS_WEEKS,
  BOOK_STAGES,
  type AdminAnalytics,
  type AdminMetrics,
  type BookStage,
  type WeeklyCount,
} from '@storvify/shared';
import { and, eq, isNotNull, isNull, not, sql, type SQL } from 'drizzle-orm';
import { BooksService } from '../books/books.service';
import { isTester } from '../customers/testers';
import { DB } from '../db/db.module';
import { VisitorsService } from './visitors.service';

// Perioderne på overblikket: seneste 30 dage og de 30 dage før.
const inLast30 = (column: unknown) => sql`${column} >= now() - interval '30 days'`;
const inPrevious30 = (column: unknown) =>
  sql`${column} >= now() - interval '60 days' and ${column} < now() - interval '30 days'`;

// Antal rækker med tidspunktet i hver af de to perioder.
const periodCount = (column: unknown) => ({
  total: sql<number>`count(*) filter (where ${inLast30(column)})::int`,
  previous: sql<number>`count(*) filter (where ${inPrevious30(column)})::int`,
});

// Ugerne regnes i dansk tid, så en signup søndag aften lander i den rigtige uge.
const week = (column: unknown) => sql`date_trunc('week', ${column} at time zone 'Europe/Copenhagen')`;

// Trinene i funnelen. Fortæl frits minder står samme sted i flowet som
// interviewet, så de tælles som det.
type FunnelStage = Exclude<BookStage, 'memories'>;
const FUNNEL_STAGES = BOOK_STAGES.filter((stage): stage is FunnelStage => stage !== 'memories');
const funnelPosition = (stage: BookStage) => FUNNEL_STAGES.indexOf(stage === 'memories' ? 'interview' : stage);

// Testbrugere og deres bøger og testgavekort tæller ikke (customers/testers.ts).
const realBook = and(isNull(books.deletedAt), not(isTester(books.creatorId)));
const realGift = sql`${giftCards.issueReason} is distinct from 'test'`;

@Injectable()
export class MetricsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly booksService: BooksService,
    private readonly visitors: VisitorsService,
  ) {}

  async overview(): Promise<AdminMetrics> {
    const [[signups], weekly, [paying], visitors] = await Promise.all([
      this.db.select(periodCount(profiles.createdAt)).from(profiles).where(not(isTester(profiles.id))),
      this.weekly(sql`select ${profiles.createdAt} from ${profiles} where not ${isTester(profiles.id)}`),
      this.payingCustomers(),
      this.visitors.count(),
    ]);

    return {
      visitors,
      signups: { total: signups?.total ?? 0, previous: signups?.previous ?? 0, weekly },
      paying: { total: paying?.total ?? 0, previous: paying?.previous ?? 0 },
    };
  }

  // Slettede bøger er ikke med nogen steder: de forsvinder helt efter 30 dage,
  // så de ellers ville få de seneste uger til at se større ud end de før.
  //
  // Forespørgslerne køres én ad gangen, ikke med Promise.all. Flere samtidige
  // forespørgsler end puljens 5 forbindelser lægges i kø på en optaget
  // forbindelse, og gennem Supabase-pooleren hænger det for forespørgsler uden
  // parametre (som optællingerne her). Siden er kun for admin, så et halvt
  // sekund er fint.
  async analytics(): Promise<AdminAnalytics> {
    const [started] = await this.db.select(periodCount(books.createdAt)).from(books).where(realBook);
    const [paid] = await this.db.select(periodCount(books.paidAt)).from(books).where(realBook);
    const [revenue] = await this.revenue();
    const [gifts] = await this.db
      .select({
        ...periodCount(giftCards.paidAt),
        opened: sql<number>`count(${giftCards.openedAt})::int`,
        redeemed: sql<number>`count(${giftCards.redeemedAt})::int`,
        used: sql<number>`count(${giftCards.bookId})::int`,
        paid: sql<number>`count(*)::int`,
      })
      .from(giftCards)
      .where(and(isNotNull(giftCards.paidAt), realGift));
    const weekly = await this.weekly(sql`select ${books.createdAt} from ${books} where ${realBook}`);
    const purchases = await this.weekly(sql`
        select ${orders.paidAt} from ${orders} where ${orders.paidAt} is not null
        union all
        select ${giftCards.paidAt} from ${giftCards} where ${giftCards.paidAt} is not null and ${realGift}
      `);
    // En bog er lavet med en gave, når et gavekort peger på den. Tiden til
    // køb gælder kun egne køb; en gavebog er betalt fra starten.
    const [purchase] = await this.db
      .select({
        own: sql<number>`count(*) filter (where ${giftCards.id} is null)::int`,
        gift: sql<number>`count(${giftCards.id})::int`,
        days: sql<number | null>`percentile_cont(0.5) within group (order by extract(epoch from ${books.paidAt} - ${books.createdAt}) / 86400) filter (where ${giftCards.id} is null)`,
      })
      .from(books)
      .leftJoin(giftCards, eq(giftCards.bookId, books.id))
      .where(and(isNotNull(books.paidAt), realBook));
    const all = await this.booksService.allStages(not(isTester(books.creatorId)));

    const positions = all.flatMap(({ stage }) => (stage === 'unknown' ? [] : [funnelPosition(stage)]));
    const templates = new Map<string, { started: number; paid: number }>();
    for (const book of all) {
      const count = templates.get(book.template) ?? { started: 0, paid: 0 };
      count.started += 1;
      if (book.paid) count.paid += 1;
      templates.set(book.template, count);
    }

    return {
      books: { total: started?.total ?? 0, previous: started?.previous ?? 0, weekly },
      paidBooks: { total: paid?.total ?? 0, previous: paid?.previous ?? 0 },
      revenue: { total: revenue?.total ?? 0, previous: revenue?.previous ?? 0 },
      giftCards: { total: gifts?.total ?? 0, previous: gifts?.previous ?? 0 },
      purchases,
      stages: FUNNEL_STAGES.map((stage, i) => ({
        stage,
        current: positions.filter((p) => p === i).length,
        reached: positions.filter((p) => p >= i).length,
      })),
      templates: [...templates]
        .map(([template, count]) => ({ template, ...count }))
        .sort((a, b) => b.started - a.started),
      purchase: { own: purchase?.own ?? 0, gift: purchase?.gift ?? 0 },
      gifts: {
        paid: gifts?.paid ?? 0,
        opened: gifts?.opened ?? 0,
        redeemed: gifts?.redeemed ?? 0,
        used: gifts?.used ?? 0,
      },
      daysToPurchase: purchase?.days ?? null,
    };
  }

  // Antal tidspunkter pr. uge i de seneste uger. `timestamps` er en
  // forespørgsel med én kolonne. Alle uger er med, også dem uden noget, så
  // grafen ikke springer uger over.
  private async weekly(timestamps: SQL): Promise<WeeklyCount[]> {
    const rows = await this.db.execute<{ week_start: string; week: number; count: number }>(sql`
      select to_char(w, 'YYYY-MM-DD') as week_start,
             extract(week from w)::int as week,
             count(t.at)::int as count
      from generate_series(
        ${week(sql`now()`)} - (${ADMIN_METRICS_WEEKS - 1}::int * interval '1 week'),
        ${week(sql`now()`)},
        interval '1 week'
      ) as w
      left join (${timestamps}) as t(at) on ${week(sql`t.at`)} = w
      group by w
      order by w
    `);
    return rows.map((row) => ({ weekStart: row.week_start, week: row.week, count: row.count }));
  }

  // Omsætningen i øre fra betalte bøger og gavekort. Kun DKK, så beløb i
  // forskellige valutaer ikke lægges sammen.
  private revenue() {
    const payments = this.db
      .select({ amount: orders.amount, paidAt: orders.paidAt })
      .from(orders)
      .where(and(isNotNull(orders.paidAt), eq(orders.currency, 'dkk')))
      .unionAll(
        this.db
          .select({ amount: giftCards.amount, paidAt: giftCards.paidAt })
          .from(giftCards)
          .where(and(isNotNull(giftCards.paidAt), eq(giftCards.currency, 'dkk'))),
      )
      .as('payments');

    return this.db
      .select({
        total: sql<number>`coalesce(sum(${payments.amount}) filter (where ${inLast30(payments.paidAt)}), 0)::int`,
        previous: sql<number>`coalesce(sum(${payments.amount}) filter (where ${inPrevious30(payments.paidAt)}), 0)::int`,
      })
      .from(payments);
  }

  // Betalende kunder: betalte bøger og gavekort. Et gavekort købt uden konto
  // (eller fra en slettet konto) tæller som sin egen kunde. Et gavekort, vi
  // har udstedt fra admin, er ikke betalt af nogen og tæller ikke.
  private payingCustomers() {
    const payments = this.db
      .select({ payer: sql<string>`${orders.userId}::text`.as('payer'), paidAt: orders.paidAt })
      .from(orders)
      .where(isNotNull(orders.paidAt))
      .unionAll(
        this.db
          .select({
            payer: sql<string>`coalesce(${giftCards.purchaserId}::text, ${giftCards.id}::text)`.as('payer'),
            paidAt: giftCards.paidAt,
          })
          .from(giftCards)
          .where(and(isNotNull(giftCards.paidAt), isNull(giftCards.issueReason))),
      )
      .as('payments');

    return this.db
      .select({
        total: sql<number>`count(distinct ${payments.payer}) filter (where ${inLast30(payments.paidAt)})::int`,
        previous: sql<number>`count(distinct ${payments.payer}) filter (where ${inPrevious30(payments.paidAt)})::int`,
      })
      .from(payments);
  }
}
