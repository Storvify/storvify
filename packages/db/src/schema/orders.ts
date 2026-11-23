import { ORDER_NUMBER_START } from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { integer, pgSequence, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt, updatedAt } from './columns';
import { profiles } from './profiles';

// Ordrenumre, fælles for bøger (orders) og gavekort (gift_cards), så kunden
// kan nævne ét nummer over for os (docs/DOMAIN.md, "Ordrer og gaver").
export const orderNumberSeq = pgSequence('order_number_seq', { startWith: ORDER_NUMBER_START });

/** Kolonnerne, et køb har, uanset om det er en bog eller et gavekort. */
export const orderColumns = () => ({
  number: integer()
    .notNull()
    .unique()
    .default(sql`nextval('order_number_seq')`),
  // Betalingsmetoden ("card", "mobilepay" ...) og Stripes kvittering. Sættes
  // af webhooken; null for køb fra før, vi gemte dem.
  paymentMethod: text(),
  receiptUrl: text(),
});

/**
 * Et køb af en bog med Stripe Checkout (docs/DOMAIN.md, "Smagsprøve og
 * betaling"). Rækken oprettes, når brugeren sendes til Stripe, og webhooken
 * sætter paid_at. Webhooken er eneste sandhed for betaling. Ingen kortdata:
 * Stripe har dem. Uden policies: kun api'en læser tabellen.
 */
export const orders = pgTable('orders', {
  id: uuid().primaryKey().defaultRandom(),
  bookId: uuid()
    .notNull()
    .references(() => books.id, { onDelete: 'cascade' }),
  userId: uuid()
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  // Null, når kreditten betalte det hele (docs/DOMAIN.md, "Kredit").
  stripeSessionId: text().unique(),
  // Beløbet i mindste enhed (øre) og valutaen, som Stripe opkrævede.
  amount: integer(),
  currency: text(),
  paidAt: timestamp({ withTimezone: true }),
  ...orderColumns(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}).enableRLS();
