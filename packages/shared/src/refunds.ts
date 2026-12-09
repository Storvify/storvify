import { z } from 'zod';

// Refusion af et køb i admin (#86, docs/DOMAIN.md, "Refusion"). En fra staff
// anmoder, og en superadmin godkender, før pengene går tilbage via Stripe.
// Webhooken er sandheden for, om pengene er sendt.

/** Hvorfor et køb refunderes. */
export const RefundReasonSchema = z.enum(['customer_request', 'duplicate', 'dissatisfied', 'technical_error', 'other']);
export type RefundReason = z.infer<typeof RefundReasonSchema>;

/**
 * Refusionens forløb:
 * - `requested`: venter på en superadmin.
 * - `rejected`: afvist af en superadmin. Intet er sendt.
 * - `pending`: godkendt og sendt til Stripe; venter på webhooken.
 * - `succeeded`: Stripe har sendt pengene.
 * - `failed`: Stripe afviste eller kunne ikke sende pengene.
 */
export const RefundStatusSchema = z.enum(['requested', 'rejected', 'pending', 'succeeded', 'failed']);
export type RefundStatus = z.infer<typeof RefundStatusSchema>;

/** Status, hvor refusionen endnu ikke er afgjort. Kun én ad gangen pr. køb. */
export const OPEN_REFUND_STATUSES = ['requested', 'pending'] as const satisfies readonly RefundStatus[];

/** Status, der trækker fra det, der kan refunderes. */
export const COUNTED_REFUND_STATUSES = ['pending', 'succeeded'] as const satisfies readonly RefundStatus[];

/** Købet, der refunderes: en bog (orders) eller et gavekort (gift_cards). */
export const RefundTargetSchema = z.object({
  kind: z.enum(['book', 'gift']),
  id: z.uuid(),
});
export type RefundTarget = z.infer<typeof RefundTargetSchema>;

/** Højst så mange tegn i noten på en anmodning eller en afvisning. */
export const REFUND_NOTE_MAX = 500;

/** Anmod om en refusion. Beløbet er i mindste enhed (øre). */
export const RequestRefundSchema = z.object({
  target: RefundTargetSchema,
  amount: z.number().int().positive(),
  reason: RefundReasonSchema,
  note: z.string().trim().min(1).max(REFUND_NOTE_MAX),
});
export type RequestRefund = z.infer<typeof RequestRefundSchema>;

/** Afvis en anmodning. Grunden står i loggen og ses af den, der anmodede. */
export const RejectRefundSchema = z.object({ note: z.string().trim().min(1).max(REFUND_NOTE_MAX) });
export type RejectRefund = z.infer<typeof RejectRefundSchema>;

/** Refusionen af et køb, som kundens side i admin viser den. */
export const PurchaseRefundsSchema = z.object({
  // Det, der er refunderet eller sendt til Stripe.
  refunded: z.number().int(),
  // Det, der stadig kan refunderes.
  refundable: z.number().int(),
  // Status på den refusion, der venter, ellers null.
  open: z.enum(OPEN_REFUND_STATUSES).nullable(),
  // Hvorfor købet ikke kan refunderes, fx et indløst gavekort.
  blocked: z.enum(['redeemed', 'no_payment']).nullable(),
});
export type PurchaseRefunds = z.infer<typeof PurchaseRefundsSchema>;
