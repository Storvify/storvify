import { z } from 'zod';
import { GiftSchema } from './gift';

// Ordrenumre tælles fra her, fælles for bøger og gavekort, så et nummer
// aldrig findes to gange (docs/DOMAIN.md, "Ordrer og gaver").
export const ORDER_NUMBER_START = 1001;

/** Ordrenummeret, som kunden ser det: SV-1001. */
export function formatOrderNumber(number: number): string {
  return `SV-${number}`;
}

/** Det, der er fælles for et køb, uanset hvad der er købt. */
const OrderBase = z.object({
  id: z.uuid(),
  number: z.number().int(),
  paidAt: z.iso.datetime(),
  // Beløbet i mindste enhed (øre), som Stripe opkrævede.
  amount: z.number().int().nullable(),
  currency: z.string().nullable(),
  // Stripes navn for betalingsmetoden, fx "card" eller "mobilepay". Null for
  // køb fra før, vi gemte den.
  paymentMethod: z.string().nullable(),
  // Stripes kvittering. Null for køb fra før, vi gemte den.
  receiptUrl: z.url().nullable(),
  // Det, Stripe har sendt tilbage til kunden (docs/DOMAIN.md, "Refusion").
  // Standard 0, så en ny app kan læse svar fra en ældre api.
  refunded: z.number().int().default(0),
});

/** Et betalt køb under "Ordrer og gaver": et gavekort eller en bog. */
export const OrderSchema = z.discriminatedUnion('kind', [
  OrderBase.extend({ kind: z.literal('gift'), gift: GiftSchema }),
  OrderBase.extend({
    kind: z.literal('book'),
    // id er null, når bogen er slettet; købet står der stadig. Titlen er tom,
    // når bogen er slettet helt.
    book: z.object({ id: z.uuid().nullable(), title: z.string() }),
  }),
]);
export type Order = z.infer<typeof OrderSchema>;

export const OrdersSchema = z.object({ orders: z.array(OrderSchema) });
export type Orders = z.infer<typeof OrdersSchema>;
