import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { aiUsage, bookChapters, books, costSettings, fixedCosts, isTester, type Db } from '@storvify/db';
import {
  AI_BUDGET_PER_BOOK_USD,
  audioBudget,
  audioSegments,
  COST_REPORT_MONTHS,
  COST_STAGES,
  costStage,
  netOfPayment,
  STORE_FEE,
  VAT_RATE,
  USD_TO_DKK,
  usdToOre,
  type AdminCostReport,
  type BookMargin,
  type FixedCost,
  type SaveFixedCost,
  type SetCostsFrom,
} from '@storvify/shared';
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, not, sql, sum, type SQL } from 'drizzle-orm';
import { DB } from '../db/db.module';

// Måneden i dansk tid, fx "2026-12".
const month = (column: unknown) => sql<string>`to_char(${column} at time zone 'Europe/Copenhagen', 'YYYY-MM')`;

// En bog har et dækningsbidrag, når den er betalt, ikke er en testbrugers og
// kun er betalt i DKK. En testbog er betalt med en gave til 0 kr.; dens
// forbrug tæller som spild ligesom bøger, der aldrig blev købt.
const paidBook: SQL = sql`(${books.paidAt} is not null and not ${isTester(books.creatorId)}
  and not exists (select 1 from orders o where o.book_id = ${books}.id and o.paid_at is not null and o.currency <> 'dkk'))`;

// Betingelsen "fra startdatoen" for en tidskolonne.
type Since = (column: unknown) => SQL;

// Så tæt på loftet for tekst, før en bog tæller som "tæt på".
const NEAR_LIMIT = 0.8;

// Antal bøger på listen over underskud.
const LOSSES_SHOWN = 50;

const fixedColumns = { id: fixedCosts.id, name: fixedCosts.name, amount: fixedCosts.amount };

/**
 * Hvad en bog koster os, og hvad vi tjener på den (#107). Omsætningen pr. bog
 * er det, Stripe opkrævede, plus kredit fra et gavekort, nogen har betalt for.
 * Kredit fra et gavekort, vi har udstedt, er ikke omsætning. AI-prisen kommer
 * fra ai_usage (USD) med den faste kurs.
 */
@Injectable()
export class CostsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  // Forespørgslerne køres én ad gangen (se MetricsService.analytics).
  async report(): Promise<AdminCostReport> {
    const countsFrom = await this.countsFrom();
    // Fra startdatens midnat i dansk tid. Uden startdato tæller alt.
    const since = (column: unknown): SQL =>
      countsFrom ? sql`${column} >= (${countsFrom}::date::timestamp at time zone 'Europe/Copenhagen')` : sql`true`;
    // Betalt fra startdatoen. En testbog betalt før den tæller som spild.
    const counted = and(paidBook, since(books.paidAt))!;

    const margins = await this.margins(counted, since);
    const stageCosts = await this.stageCosts(counted, since);
    const budget = await this.budget(since);
    const fixed = await this.fixed();
    const waste = await this.monthlyCost(
      this.db
        .select({ month: month(aiUsage.createdAt), usd: sum(aiUsage.cost) })
        .from(aiUsage)
        .innerJoin(books, eq(books.id, aiUsage.bookId))
        .where(and(not(counted), since(aiUsage.createdAt)))
        .groupBy(month(aiUsage.createdAt)),
    );
    const noBook = await this.monthlyCost(
      this.db
        .select({ month: month(aiUsage.createdAt), usd: sum(aiUsage.cost) })
        .from(aiUsage)
        .where(and(isNull(aiUsage.bookId), since(aiUsage.createdAt)))
        .groupBy(month(aiUsage.createdAt)),
    );

    const count = margins.length;
    const total = (pick: (book: BookMargin) => number) => margins.reduce((acc, book) => acc + pick(book), 0);
    const average = (value: number) => (count ? Math.round(value / count) : 0);
    const fixedPerMonth = fixed.reduce((acc, cost) => acc + cost.amount, 0);

    // Måneder før startdatoen vises ikke; de var test.
    const shown = lastMonths(COST_REPORT_MONTHS).filter((key) => !countsFrom || key >= countsFrom.slice(0, 7));
    const months = shown.map((key) => {
      const paid = margins.filter((book) => book.month === key);
      const net = paid.reduce((acc, book) => acc + book.net, 0);
      const cost = paid.reduce((acc, book) => acc + book.cost, 0);
      const wasted = waste.get(key) ?? 0;
      const withoutBook = noBook.get(key) ?? 0;
      return {
        month: key,
        books: paid.length,
        net,
        cost,
        margin: net - cost,
        losses: paid.filter((book) => book.margin < 0).length,
        waste: wasted,
        noBook: withoutBook,
        result: net - cost - wasted - withoutBook - fixedPerMonth,
      };
    });

    return {
      rate: USD_TO_DKK,
      countsFrom,
      perBook: {
        books: count,
        paid: average(total((book) => book.paid)),
        net: average(total((book) => book.net)),
        cost: average(total((book) => book.cost)),
        margin: average(total((book) => book.margin)),
        stages: COST_STAGES.map((stage) => ({ stage, cost: average(stageCosts.get(stage) ?? 0) })),
      },
      budget,
      fixed,
      months,
      losses: margins
        .filter((book) => book.margin < 0)
        .sort((a, b) => a.margin - b.margin)
        .slice(0, LOSSES_SHOWN)
        .map(({ month: _month, ...book }) => book),
    };
  }

  // Betalte bøger med det, kunden betalte, og AI-forbruget.
  private async margins(counted: SQL, since: Since): Promise<(BookMargin & { month: string })[]> {
    const rows = await this.db
      .select({
        bookId: books.id,
        userId: books.creatorId,
        template: books.template,
        paidAt: books.paidAt,
        month: month(books.paidAt),
        stripe: sql<string>`coalesce((
          select sum(o.amount) from orders o where o.book_id = ${books}.id and o.paid_at is not null
        ), 0)`,
        giftCredit: sql<string>`coalesce((
          select -sum(c.amount) from credit_entries c
          join orders o on o.id = c.order_id
          join credit_entries g on g.id = c.grant_id
          join gift_cards gc on gc.id = g.gift_card_id
          where o.book_id = ${books}.id and o.paid_at is not null and gc.amount is not null and gc.currency = 'dkk'
        ), 0)`,
        // Det, Stripe har sendt tilbage (docs/DOMAIN.md, "Refusion").
        refunded: sql<string>`coalesce((
          select sum(r.amount) from refunds r join orders o on o.id = r.order_id
          where o.book_id = ${books}.id and r.status = 'succeeded'
        ), 0)`,
        // Betalt i mobilappen minus refusioner: det, butikken tager sin andel af.
        inApp: sql<string>`coalesce((
          select sum(o.amount - coalesce((
            select sum(r.amount) from refunds r where r.order_id = o.id and r.status = 'succeeded'
          ), 0)) from orders o where o.book_id = ${books}.id and o.paid_at is not null and o.store is not null
        ), 0)`,
        usd: sql<string>`coalesce((
          select sum(u.cost) from ai_usage u where u.book_id = ${books}.id and ${since(sql`u.created_at`)}
        ), 0)`,
      })
      .from(books)
      .where(counted);
    return rows.map((row) => {
      const stripe = Number(row.stripe);
      const giftCredit = Number(row.giftCredit);
      const refunded = Number(row.refunded);
      // Gebyret regnes pr. betaling: købet i Stripe og købet af gavekortet.
      // En refusion giver momsen tilbage, men Stripe beholder gebyret.
      const net =
        netOfPayment(stripe) +
        netOfPayment(giftCredit) -
        Math.round(refunded / (1 + VAT_RATE)) -
        Math.round(Number(row.inApp) * STORE_FEE);
      const cost = usdToOre(Number(row.usd));
      return {
        bookId: row.bookId,
        userId: row.userId,
        template: row.template,
        paidAt: row.paidAt!.toISOString(),
        month: row.month,
        paid: stripe + giftCredit - refunded,
        net,
        cost,
        margin: net - cost,
      };
    });
  }

  // AI-forbruget for de betalte bøger i øre, lagt sammen pr. trin.
  private async stageCosts(counted: SQL, since: Since) {
    const rows = await this.db
      .select({ step: aiUsage.step, usd: sum(aiUsage.cost) })
      .from(aiUsage)
      .innerJoin(books, eq(books.id, aiUsage.bookId))
      .where(and(counted, since(aiUsage.createdAt)))
      .groupBy(aiUsage.step);
    const stages = new Map<string, number>();
    for (const row of rows) {
      const stage = costStage(row.step);
      stages.set(stage, (stages.get(stage) ?? 0) + usdToOre(Number(row.usd)));
    }
    return stages;
  }

  // Alle bøger med forbrug, også dem der ikke er købt: loftet gælder dem alle.
  private async budget(since: Since): Promise<AdminCostReport['budget']> {
    const textPerBook = this.db
      .select({ spent: sum(aiUsage.cost).mapWith(Number).as('spent') })
      .from(aiUsage)
      .where(and(isNotNull(aiUsage.bookId), ne(aiUsage.step, 'book_audio'), since(aiUsage.createdAt)))
      .groupBy(aiUsage.bookId)
      .as('text_per_book');
    const [text] = await this.db
      .select({
        near: sql<number>`count(*) filter (where ${textPerBook.spent} >= ${AI_BUDGET_PER_BOOK_USD * NEAR_LIMIT})::int`,
        max: sql<string>`coalesce(max(${textPerBook.spent}), 0)`,
      })
      .from(textPerBook);

    // Lydens loft afhænger af bogens tegn, så det regnes som i workeren.
    const audio = await this.db
      .select({ bookId: aiUsage.bookId, usd: sum(aiUsage.cost) })
      .from(aiUsage)
      .where(and(eq(aiUsage.step, 'book_audio'), since(aiUsage.createdAt)))
      .groupBy(aiUsage.bookId);
    const bookIds = audio.flatMap((row) => (row.bookId ? [row.bookId] : []));
    const chapters = bookIds.length
      ? await this.db
          .select({ bookId: bookChapters.bookId, title: bookChapters.title, content: bookChapters.content })
          .from(bookChapters)
          .where(inArray(bookChapters.bookId, bookIds))
      : [];
    const chars = new Map<string, number>();
    for (const chapter of chapters) {
      const length = audioSegments(chapter).reduce((acc, segment) => acc + segment.text.length, 0);
      chars.set(chapter.bookId, (chars.get(chapter.bookId) ?? 0) + length);
    }
    const shares = audio.flatMap((row) => {
      const limit = row.bookId ? audioBudget(chars.get(row.bookId) ?? 0) : 0;
      return limit > 0 ? [Number(row.usd) / limit] : [];
    });

    return {
      textLimitUsd: AI_BUDGET_PER_BOOK_USD,
      textNearLimit: text?.near ?? 0,
      textMaxUsd: Number(text?.max ?? 0),
      audioBooks: bookIds.length,
      audioMaxShare: shares.length ? Math.max(...shares) : 0,
    };
  }

  private async monthlyCost(query: Promise<{ month: string; usd: string | null }[]>) {
    return new Map((await query).map((row) => [row.month, usdToOre(Number(row.usd ?? 0))]));
  }

  // Den nyeste startdato. Ingen række tæller alt med.
  private async countsFrom(): Promise<string | null> {
    const [row] = await this.db
      .select({ countsFrom: costSettings.countsFrom })
      .from(costSettings)
      .orderBy(desc(costSettings.createdAt))
      .limit(1);
    return row?.countsFrom ?? null;
  }

  async setCountsFrom(staffId: string, input: SetCostsFrom): Promise<void> {
    await this.db.insert(costSettings).values({ countsFrom: input.countsFrom, changedBy: staffId });
  }

  async fixed(): Promise<FixedCost[]> {
    return this.db.select(fixedColumns).from(fixedCosts).orderBy(asc(fixedCosts.createdAt));
  }

  async addFixed(staffId: string, input: SaveFixedCost): Promise<FixedCost> {
    const [row] = await this.db
      .insert(fixedCosts)
      .values({ ...input, changedBy: staffId })
      .returning(fixedColumns);
    return row!;
  }

  async updateFixed(staffId: string, id: string, input: SaveFixedCost): Promise<FixedCost> {
    const [row] = await this.db
      .update(fixedCosts)
      .set({ ...input, changedBy: staffId })
      .where(eq(fixedCosts.id, id))
      .returning(fixedColumns);
    if (!row) throw new NotFoundException();
    return row;
  }

  async removeFixed(id: string): Promise<void> {
    const rows = await this.db.delete(fixedCosts).where(eq(fixedCosts.id, id)).returning({ id: fixedCosts.id });
    if (rows.length === 0) throw new NotFoundException();
  }
}

/** De seneste måneder i dansk tid, ældste først, fx ["2026-07", …, "2026-12"]. */
function lastMonths(count: number): string[] {
  const [year, monthNumber] = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Copenhagen',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .split('-')
    .map(Number) as [number, number];
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(year, monthNumber - 1 - (count - 1 - i), 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}
