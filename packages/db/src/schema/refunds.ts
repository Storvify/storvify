import { RefundReasonSchema, RefundStatusSchema, type RefundReason, type RefundStatus } from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { authUsers } from 'drizzle-orm/supabase';
import { createdAt, oneOf, updatedAt } from './columns';
import { giftCards } from './gifts';
import { orders } from './orders';

/**
 * Refusioner af køb (docs/DOMAIN.md, "Refusion", #86). En fra staff anmoder,
 * og en superadmin godkender, før api'en beder Stripe sende pengene. Webhooken
 * sætter status til succeeded eller failed. Også refusioner lavet direkte i
 * Stripe-dashboardet står her (uden requested_by). Et køb kan refunderes i
 * flere dele, men kun én refusion ad gangen må være åben. Uden policies: kun
 * api'en læser og skriver.
 */
export const refunds = pgTable(
  'refunds',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Præcis én af de to: købet af en bog eller af et gavekort. Følger købet,
    // så den slettes med det (fx når en slettet bog fjernes helt).
    orderId: uuid().references(() => orders.id, { onDelete: 'cascade' }),
    giftCardId: uuid().references(() => giftCards.id, { onDelete: 'cascade' }),
    // I mindste enhed (øre), i købets valuta.
    amount: integer().notNull(),
    currency: text().notNull(),
    reason: text().$type<RefundReason>().notNull(),
    note: text().notNull(),
    status: text().$type<RefundStatus>().notNull(),
    // Staff bliver stående i historikken, hvis kontoen slettes.
    requestedBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    decidedBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    decidedAt: timestamp({ withTimezone: true }),
    decisionNote: text(),
    stripeRefundId: text().unique(),
    failureReason: text(),
    succeededAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('refunds_order_id_idx').on(t.orderId),
    index('refunds_gift_card_id_idx').on(t.giftCardId),
    index('refunds_status_idx').on(t.status),
    // Kun én åben refusion pr. køb, så to anmodninger ikke kan godkendes oven i hinanden.
    uniqueIndex('refunds_open_order_idx')
      .on(t.orderId)
      .where(sql`status in ('requested', 'pending')`),
    uniqueIndex('refunds_open_gift_card_idx')
      .on(t.giftCardId)
      .where(sql`status in ('requested', 'pending')`),
    check('refunds_target_check', sql`(order_id is null) <> (gift_card_id is null)`),
    check('refunds_amount_check', sql`amount > 0`),
    check('refunds_status_check', oneOf('status', RefundStatusSchema.options)),
    check('refunds_reason_check', oneOf('reason', RefundReasonSchema.options)),
  ],
).enableRLS();
