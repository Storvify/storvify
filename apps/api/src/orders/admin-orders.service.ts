import { Inject, Injectable } from '@nestjs/common';
import { giftCards, orders, profiles, refunds, type Db } from '@storvify/db';
import {
  ADMIN_PAGE_SIZE,
  stripeDashboardUrl,
  type AdminOrder,
  type AdminOrderFilter,
  type AdminOrderList,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { orderNumber } from '../customers/customers.service';
import { DB } from '../db/db.module';

// Bøger og købte gavekort i én liste. Et udstedt gavekort er ikke et køb.
const purchases = sql`(
  select id, 'book' as kind, number, paid_at, amount, currency, template,
    user_id as customer_id, coalesce(stripe_session_id, stripe_payment_intent_id) as stripe_id
  from ${orders} where paid_at is not null
  union all
  select id, 'gift', number, paid_at, amount, currency, null, purchaser_id, stripe_session_id
  from ${giftCards} where paid_at is not null and issue_reason is null
) o`;

/** Alle betalte køb til admin, nyeste først, også fra slettede konti (docs/DOMAIN.md, "Ordrer og gaver"). */
@Injectable()
export class AdminOrdersService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async list({ q, offset }: AdminOrderFilter): Promise<AdminOrderList> {
    const number = q ? orderNumber(q) : null;
    if (q && number === null) return { items: [], total: 0 };
    const where = number === null ? undefined : sql`o.number = ${number}`;
    const [rows, [total]] = await Promise.all([
      this.db
        .select({
          id: sql<string>`o.id`,
          kind: sql<AdminOrder['kind']>`o.kind`,
          number: sql<number>`o.number`,
          paidAt: sql<string | Date>`o.paid_at`,
          amount: sql<number | null>`o.amount`,
          currency: sql<string | null>`o.currency`,
          template: sql<string | null>`o.template`,
          stripeId: sql<string | null>`o.stripe_id`,
          customerId: sql<string | null>`o.customer_id`,
          name: sql<string | null>`(select p.name from ${profiles} p where p.id = o.customer_id)`,
          email: sql<string | null>`(select u.email from auth.users u where u.id = o.customer_id)`,
          refunded: sql<number>`(select coalesce(sum(r.amount), 0)::int from ${refunds} r
            where r.status = 'succeeded' and (r.order_id = o.id or r.gift_card_id = o.id))`,
        })
        .from(purchases)
        .where(where)
        .orderBy(sql`o.paid_at desc, o.number desc`)
        .limit(ADMIN_PAGE_SIZE)
        .offset(offset),
      this.db.select({ count: sql<number>`count(*)::int` }).from(purchases).where(where),
    ]);
    return {
      items: rows.map(({ customerId, name, email, paidAt, stripeId, ...row }) => ({
        ...row,
        paidAt: new Date(paidAt).toISOString(),
        customer: customerId ? { id: customerId, name, email } : null,
        stripeUrl: stripeDashboardUrl(stripeId),
      })),
      total: total?.count ?? 0,
    };
  }
}
