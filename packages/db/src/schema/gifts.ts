import { LocaleSchema, type Locale } from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { check, date, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt, oneOf, updatedAt } from './columns';
import { profiles } from './profiles';

/**
 * Et gavebevis på én bog (docs/DOMAIN.md, "Gavekort"). Rækken oprettes, når
 * køberen sendes til Stripe, og webhooken sætter paid_at. Workeren mailer
 * koden til modtageren på deliver_on (dansk dato) og sætter sent_at. Ved
 * indløsning sættes redeemed_by, og modtagerens næste nye bog får book_id og
 * er betalt. Uden policies: kun api'en og workeren læser tabellen.
 */
export const giftCards = pgTable(
  'gift_cards',
  {
    id: uuid().primaryKey().defaultRandom(),
    code: text().notNull().unique(),
    // Køberen. Gaven gælder stadig, hvis køberen sletter sin konto.
    purchaserId: uuid().references(() => profiles.id, { onDelete: 'set null' }),
    stripeSessionId: text().notNull().unique(),
    amount: integer(),
    currency: text(),
    paidAt: timestamp({ withTimezone: true }),
    recipientName: text().notNull(),
    recipientEmail: text().notNull(),
    fromName: text().notNull(),
    message: text(),
    // Køberens sprog, som mailen til modtageren skrives på.
    locale: text().$type<Locale>().notNull(),
    deliverOn: date({ mode: 'string' }).notNull(),
    sentAt: timestamp({ withTimezone: true }),
    redeemedBy: uuid().references(() => profiles.id, { onDelete: 'set null' }),
    redeemedAt: timestamp({ withTimezone: true }),
    bookId: uuid()
      .unique()
      .references(() => books.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('gift_cards_code_check', sql`${t.code} ~ '^[A-Z0-9]{6,12}$'`),
    check('gift_cards_locale_check', oneOf('locale', LocaleSchema.options)),
    index('gift_cards_purchaser_idx').on(t.purchaserId),
    index('gift_cards_redeemed_by_idx').on(t.redeemedBy),
    // Workerens opslag: betalte, ikke sendte gaver.
    index('gift_cards_unsent_idx').on(t.deliverOn).where(sql`${t.sentAt} is null and ${t.paidAt} is not null`),
  ],
).enableRLS();
