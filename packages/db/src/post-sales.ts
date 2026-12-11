import { addMoney, type Money } from '@storvify/shared';
import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import type { Db } from './client';
import { giftCards, orders, profiles } from './schema';

export interface PostSales {
  purchases: number;
  revenue: Money[];
}

/**
 * Køb pr. opslag: betalte bøger og gavekort fra brugere, der kom fra opslaget,
 * da de oprettede kontoen (profiles.source_post_id). Gavekort udstedt fra admin
 * har ingen Stripe-session og tæller ikke. Bruges af api'en (Resultater) og
 * workeren (udkastene lærer af, hvad der sælger).
 */
export async function postSales(db: Db, postIds: string[]): Promise<Map<string, PostSales>> {
  if (postIds.length === 0) return new Map();
  const count = sql<number>`count(*)`.mapWith(Number);
  const [books, gifts] = await Promise.all([
    db
      .select({
        postId: profiles.sourcePostId,
        currency: orders.currency,
        count,
        amount: sql<number>`coalesce(sum(${orders.amount}), 0)`.mapWith(Number),
      })
      .from(orders)
      .innerJoin(profiles, eq(profiles.id, orders.userId))
      .where(and(isNotNull(orders.paidAt), inArray(profiles.sourcePostId, postIds)))
      .groupBy(profiles.sourcePostId, orders.currency),
    db
      .select({
        postId: profiles.sourcePostId,
        currency: giftCards.currency,
        count,
        amount: sql<number>`coalesce(sum(${giftCards.amount}), 0)`.mapWith(Number),
      })
      .from(giftCards)
      .innerJoin(profiles, eq(profiles.id, giftCards.purchaserId))
      .where(and(isNotNull(giftCards.paidAt), isNotNull(giftCards.stripeSessionId), inArray(profiles.sourcePostId, postIds)))
      .groupBy(profiles.sourcePostId, giftCards.currency),
  ]);
  const sales = new Map<string, PostSales>();
  for (const row of [...books, ...gifts]) {
    const post = sales.get(row.postId!) ?? { purchases: 0, revenue: [] };
    post.purchases += row.count;
    // Et køb betalt helt med kredit har intet beløb.
    if (row.currency) post.revenue = addMoney([...post.revenue, { currency: row.currency, amount: row.amount }]);
    sales.set(row.postId!, post);
  }
  return sales;
}
