import { Inject, Injectable } from '@nestjs/common';
import { giftCards, orders, profiles, type Db } from '@storvify/db';
import { ADMIN_METRICS_WEEKS, type AdminMetrics } from '@storvify/shared';
import { and, isNotNull, isNull, sql } from 'drizzle-orm';
import { DB } from '../db/db.module';

// Perioderne på overblikket: seneste 30 dage og de 30 dage før.
const inLast30 = (column: unknown) => sql`${column} >= now() - interval '30 days'`;
const inPrevious30 = (column: unknown) =>
  sql`${column} >= now() - interval '60 days' and ${column} < now() - interval '30 days'`;

// Ugerne regnes i dansk tid, så en signup søndag aften lander i den rigtige uge.
const week = (column: unknown) => sql`date_trunc('week', ${column} at time zone 'Europe/Copenhagen')`;

@Injectable()
export class MetricsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async overview(): Promise<AdminMetrics> {
    const [[signups], weekly, [paying]] = await Promise.all([
      this.db
        .select({
          total: sql<number>`count(*) filter (where ${inLast30(profiles.createdAt)})::int`,
          previous: sql<number>`count(*) filter (where ${inPrevious30(profiles.createdAt)})::int`,
        })
        .from(profiles),
      this.weeklySignups(),
      this.payingCustomers(),
    ]);

    return {
      signups: { total: signups?.total ?? 0, previous: signups?.previous ?? 0, weekly },
      paying: { total: paying?.total ?? 0, previous: paying?.previous ?? 0 },
    };
  }

  // Alle uger med, også dem uden signups, så grafen ikke springer uger over.
  private async weeklySignups(): Promise<AdminMetrics['signups']['weekly']> {
    const rows = await this.db.execute<{ week_start: string; week: number; count: number }>(sql`
      select to_char(w, 'YYYY-MM-DD') as week_start,
             extract(week from w)::int as week,
             count(${profiles.id})::int as count
      from generate_series(
        ${week(sql`now()`)} - (${ADMIN_METRICS_WEEKS - 1}::int * interval '1 week'),
        ${week(sql`now()`)},
        interval '1 week'
      ) as w
      left join ${profiles} on ${week(profiles.createdAt)} = w
      group by w
      order by w
    `);
    return rows.map((row) => ({ weekStart: row.week_start, week: row.week, count: row.count }));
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
