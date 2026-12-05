import { refunds, type Db } from '@storvify/db';
import { COUNTED_REFUND_STATUSES, OPEN_REFUND_STATUSES, type PurchaseRefunds, type RefundTarget } from '@storvify/shared';
import { and, inArray, sql } from 'drizzle-orm';

type Exec = Pick<Db, 'select'>;

/** Refunderet og åben refusion pr. køb, til lister over køb. */
export type RefundTotals = { refunded: number; succeeded: number; open: PurchaseRefunds['open'] };

/**
 * Det, der er refunderet (sendt til Stripe eller gennemført), det, Stripe har
 * gennemført, og den åbne refusion pr. køb. Køb uden refusioner er ikke med i
 * kortet.
 */
export async function refundTotals(
  db: Exec,
  kind: RefundTarget['kind'],
  ids: string[],
): Promise<Map<string, RefundTotals>> {
  if (ids.length === 0) return new Map();
  const column = kind === 'book' ? refunds.orderId : refunds.giftCardId;
  const rows = await db
    .select({
      id: sql<string>`${column}`,
      refunded: sql<number>`coalesce(sum(${refunds.amount}) filter (where ${inArray(refunds.status, [...COUNTED_REFUND_STATUSES])}), 0)::int`,
      succeeded: sql<number>`coalesce(sum(${refunds.amount}) filter (where ${refunds.status} = 'succeeded'), 0)::int`,
      open: sql<PurchaseRefunds['open']>`max(${refunds.status}) filter (where ${inArray(refunds.status, [...OPEN_REFUND_STATUSES])})`,
    })
    .from(refunds)
    .where(and(inArray(column, ids)))
    .groupBy(column);
  return new Map(rows.map((row) => [row.id, { refunded: row.refunded, succeeded: row.succeeded, open: row.open }]));
}

/** Refusionen af ét køb, som kundens side i admin viser den. */
export function purchaseRefunds(
  totals: RefundTotals | undefined,
  amount: number | null,
  blocked: PurchaseRefunds['blocked'],
): PurchaseRefunds {
  const refunded = totals?.refunded ?? 0;
  const noPayment = !amount;
  return {
    refunded,
    refundable: noPayment || blocked ? 0 : Math.max(0, amount - refunded),
    open: totals?.open ?? null,
    blocked: noPayment ? 'no_payment' : blocked,
  };
}
