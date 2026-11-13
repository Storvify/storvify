import { z } from 'zod';
import { BookPriceSchema } from './sample';

/**
 * Et betalt køb af en bog, som køberen ser det under "Ordrer og gaver".
 * Købte gavekort står på gaven selv (`Gift.paid`).
 */
export const BookOrderSchema = z.object({
  id: z.uuid(),
  // Null, når bogen er slettet; købet står der stadig.
  bookId: z.uuid().nullable(),
  title: z.string(),
  // Det, Stripe opkrævede. Null, hvis beløbet ikke blev gemt.
  paid: BookPriceSchema,
  paidAt: z.iso.datetime(),
});
export type BookOrder = z.infer<typeof BookOrderSchema>;

export const BookOrdersSchema = z.object({ orders: z.array(BookOrderSchema) });
export type BookOrders = z.infer<typeof BookOrdersSchema>;
