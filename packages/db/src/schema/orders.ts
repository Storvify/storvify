import { ORDER_NUMBER_START, type Store } from '@storvify/shared';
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
 * betaling"). Mobilappen bruger en PaymentIntent i stedet. Rækken oprettes,
 * når brugeren sendes til Stripe, og webhooken sætter paid_at. Webhooken er
 * eneste sandhed for betaling. Ingen kortdata: Stripe har dem. Uden policies:
 * kun api'en læser tabellen.
 */
export const orders = pgTable('orders', {
  id: uuid().primaryKey().defaultRandom(),
  // Null, når bogen er slettet helt. Købet bevares altid (docs/RETENTION.md).
  bookId: uuid().references(() => books.id, { onDelete: 'set null' }),
  // Null, når kontoen er slettet.
  userId: uuid().references(() => profiles.id, { onDelete: 'set null' }),
  // Bogtypen, så købet kan beskrives, når bogen er væk.
  template: text(),
  // Null, når kreditten betalte det hele (docs/DOMAIN.md, "Kredit").
  stripeSessionId: text().unique(),
  // Køb i mobilappen betales med en PaymentIntent i stedet for en session.
  // En ordre har højst én af de to.
  stripePaymentIntentId: text().unique(),
  // Butikken, salget skal meldes til, og dens kvittering for købet.
  store: text().$type<Store>(),
  storeToken: text(),
  // Beløbet i mindste enhed (øre) og valutaen, som Stripe opkrævede.
  amount: integer(),
  currency: text(),
  paidAt: timestamp({ withTimezone: true }),
  // Hvornår brugeren satte fluebenet og bad os gå i gang med det samme, så
  // fortrydelsesretten bortfalder, når skrivningen starter (forbrugeraftale-
  // loven § 18, stk. 2, nr. 13). Null for køb fra før fluebenet.
  withdrawalWaivedAt: timestamp({ withTimezone: true }),
  ...orderColumns(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}).enableRLS();
