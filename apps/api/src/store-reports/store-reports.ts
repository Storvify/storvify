import { orders, refunds, storeReports, type Tx } from '@storvify/db';
import { and, eq } from 'drizzle-orm';

type Order = typeof orders.$inferSelect;
type RefundRow = typeof refunds.$inferSelect;

// Apple skal også have besked om en kvittering, der ikke blev til et køb.
const UNUSED_AFTER_MS = 24 * 60 * 60 * 1000;

/** Kvitteringen er udleveret. Bliver der ikke købt inden et døgn, meldes den ubrugt. */
export async function queueUnused(tx: Tx, order: Order): Promise<void> {
  if (order.store !== 'apple' || !order.storeToken) return;
  await tx.insert(storeReports).values({
    store: 'apple',
    kind: 'unused',
    orderId: order.id,
    token: order.storeToken,
    amount: 0,
    currency: 'dkk',
    occurredAt: order.createdAt,
    sendAfter: new Date(order.createdAt.getTime() + UNUSED_AFTER_MS),
  });
}

/** Salget skal meldes. Kaldes i samme transaktion, som markerer ordren betalt. */
export async function queuePurchase(tx: Tx, order: Order): Promise<void> {
  if (!order.store || !order.paidAt || !order.amount) return;
  await tx
    .delete(storeReports)
    .where(and(eq(storeReports.orderId, order.id), eq(storeReports.kind, 'unused'), eq(storeReports.status, 'pending')));
  await tx
    .insert(storeReports)
    .values({
      store: order.store,
      kind: 'purchase',
      // Uden kvittering kan salget ikke sendes automatisk (iOS før 27.2).
      status: order.storeToken ? 'pending' : 'manual',
      orderId: order.id,
      token: order.storeToken,
      amount: order.amount,
      currency: order.currency ?? 'dkk',
      occurredAt: order.paidAt,
      sendAfter: order.paidAt,
    })
    .onConflictDoNothing();
}

/** En gennemført refusion, også en delvis. Kun hvis salget var i appen. */
export async function queueRefund(tx: Tx, refund: RefundRow): Promise<void> {
  if (!refund.orderId || !refund.succeededAt) return;
  const [purchase] = await tx
    .select()
    .from(storeReports)
    .where(and(eq(storeReports.orderId, refund.orderId), eq(storeReports.kind, 'purchase')));
  if (!purchase) return;
  await tx
    .insert(storeReports)
    .values({
      store: purchase.store,
      kind: 'refund',
      status: purchase.status === 'manual' ? 'manual' : 'pending',
      orderId: refund.orderId,
      refundId: refund.id,
      purchaseId: purchase.id,
      token: purchase.token,
      amount: refund.amount,
      currency: refund.currency,
      occurredAt: refund.succeededAt,
      sendAfter: refund.succeededAt,
    })
    .onConflictDoNothing();
}
