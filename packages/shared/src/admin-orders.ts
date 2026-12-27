import { z } from 'zod';

/** Fanen Ordrer i admin: alle betalte køb, også fra slettede konti. */
export const AdminOrderFilterSchema = z.object({
  // Ordrenummer (SV-1001 eller 1001).
  q: z.string().trim().max(200).optional(),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminOrderFilter = z.infer<typeof AdminOrderFilterSchema>;

export const AdminOrderSchema = z.object({
  id: z.uuid(),
  kind: z.enum(['book', 'gift']),
  number: z.number(),
  paidAt: z.string(),
  amount: z.number().nullable(),
  currency: z.string().nullable(),
  // Det, Stripe har sendt tilbage, i øre.
  refunded: z.number(),
  // Bogtypen; null for et gavekort.
  template: z.string().nullable(),
  // Null, når kontoen er slettet, eller gavekortet blev købt uden konto.
  customer: z.object({ id: z.uuid(), name: z.string().nullable(), email: z.string().nullable() }).nullable(),
  stripeUrl: z.string().nullable(),
});
export type AdminOrder = z.infer<typeof AdminOrderSchema>;

export const AdminOrderListSchema = z.object({ items: z.array(AdminOrderSchema), total: z.number() });
export type AdminOrderList = z.infer<typeof AdminOrderListSchema>;
