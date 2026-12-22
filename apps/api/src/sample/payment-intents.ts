import { ConflictException } from '@nestjs/common';
import { creditEntries, orders, type Db } from '@storvify/db';
import { and, eq, exists, isNotNull, isNull, lt } from 'drizzle-orm';
import type Stripe from 'stripe';
import { releaseCredit } from '../credits/credits';

// Så længe holder et opgivet køb på kreditten, som på web.
const HOLD_MS = 31 * 60 * 1000;

/** Pengene er trukket eller på vej, så købet kan ikke stoppes. */
export const isTaken = (status: Stripe.PaymentIntent.Status): boolean =>
  status === 'succeeded' || status === 'processing';

async function cancel(db: Db, stripe: Stripe, orderId: string, intentId: string): Promise<boolean> {
  const intent = await stripe.paymentIntents.retrieve(intentId);
  if (isTaken(intent.status)) return false;
  if (intent.status !== 'canceled') await stripe.paymentIntents.cancel(intentId);
  await releaseCredit(db, orderId);
  return true;
}

const openIntents = and(isNull(orders.paidAt), isNotNull(orders.stripePaymentIntentId));

/** Før et nyt køb af bogen: de gamle betalinger i appen stoppes, så man ikke betaler to gange. */
export async function cancelBookIntents(db: Db, stripe: Stripe, bookId: string): Promise<void> {
  const open = await db
    .select({ id: orders.id, intentId: orders.stripePaymentIntentId })
    .from(orders)
    .where(and(eq(orders.bookId, bookId), openIntents));
  for (const order of open) {
    if (!(await cancel(db, stripe, order.id, order.intentId!))) {
      throw new ConflictException('The book is already paid');
    }
  }
}

/**
 * En PaymentIntent udløber ikke af sig selv som en Checkout-session. Derfor
 * frigives kreditten fra brugerens opgivne køb, når kreditten læses.
 */
export async function releaseStaleIntents(db: Db, stripe: Stripe, userId: string): Promise<void> {
  const stale = await db
    .select({ id: orders.id, intentId: orders.stripePaymentIntentId })
    .from(orders)
    .where(
      and(
        eq(orders.userId, userId),
        openIntents,
        lt(orders.createdAt, new Date(Date.now() - HOLD_MS)),
        exists(db.select({ id: creditEntries.id }).from(creditEntries).where(eq(creditEntries.orderId, orders.id))),
      ),
    );
  for (const order of stale) await cancel(db, stripe, order.id, order.intentId!);
}
