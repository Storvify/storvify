import { GIFT_DEFAULT_SEND_TIME, GiftDeliverySchema, LocaleSchema, type GiftDelivery, type Locale } from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { boolean, check, date, index, integer, pgTable, text, time, timestamp, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt, oneOf, updatedAt } from './columns';
import { orderColumns } from './orders';
import { profiles } from './profiles';

/**
 * Et gavebevis på én bog (docs/DOMAIN.md, "Gavekort"). Rækken oprettes, når
 * køberen sendes til Stripe, og webhooken sætter paid_at. Workeren mailer
 * koden til modtageren på deliver_on kl. deliver_time (dansk tid) og sætter sent_at. Ved
 * indløsning sættes redeemed_by, og modtagerens næste nye bog får book_id og
 * er betalt. En gave med delivery = 'print' printer køberen selv, så den
 * sendes aldrig og har ingen modtagermail. Uden policies: kun api'en og workeren læser tabellen.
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
    ...orderColumns(),
    recipientName: text().notNull(),
    // Kun når gaven sendes på mail.
    recipientEmail: text(),
    fromName: text().notNull(),
    message: text(),
    // Køberens sprog, som mailen til modtageren skrives på.
    locale: text().$type<Locale>().notNull(),
    deliverOn: date({ mode: 'string' }).notNull(),
    // Klokkeslættet på deliver_on (dansk tid), hvor mailen sendes. Læses som "HH:MM:SS".
    deliverTime: time().notNull().default(GIFT_DEFAULT_SEND_TIME),
    delivery: text().$type<GiftDelivery>().notNull().default('email'),
    // Køberen får en kopi af mailen til modtageren.
    copyToBuyer: boolean().notNull().default(false),
    // Sider, køberen har givet med oven i bogen (GIFT_EXTRA_PAGES). Kopieres
    // til books.extra_pages ved indløsning.
    extraPages: integer().notNull().default(0),
    sentAt: timestamp({ withTimezone: true }),
    // Første gang en anden end køberen åbnede gaven på /gift/{code}.
    openedAt: timestamp({ withTimezone: true }),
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
    check('gift_cards_delivery_check', oneOf('delivery', GiftDeliverySchema.options)),
    check('gift_cards_extra_pages_check', sql`${t.extraPages} >= 0`),
    index('gift_cards_purchaser_idx').on(t.purchaserId),
    index('gift_cards_redeemed_by_idx').on(t.redeemedBy),
    // Workerens opslag: betalte, ikke sendte gaver, der skal på mail.
    index('gift_cards_unsent_idx')
      .on(t.deliverOn)
      .where(sql`${t.sentAt} is null and ${t.paidAt} is not null and ${t.delivery} = 'email'`),
  ],
).enableRLS();
