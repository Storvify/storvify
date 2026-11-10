import { integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt, updatedAt } from './columns';
import { profiles } from './profiles';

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
  stripeSessionId: text().notNull().unique(),
  // Beløbet i mindste enhed (øre) og valutaen, som Stripe opkrævede.
  amount: integer(),
  currency: text(),
  paidAt: timestamp({ withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}).enableRLS();
