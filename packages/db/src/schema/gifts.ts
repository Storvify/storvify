import {
  GIFT_DEFAULT_SEND_TIME,
  GiftDeliverySchema,
  GiftIssueReasonSchema,
  LocaleSchema,
  type GiftDelivery,
  type GiftIssueReason,
  type Locale,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { boolean, check, date, index, integer, pgTable, text, time, timestamp, uuid } from 'drizzle-orm/pg-core';
import { authUsers } from 'drizzle-orm/supabase';
import { books } from './books';
import { createdAt, oneOf, updatedAt } from './columns';
import { orderColumns } from './orders';
import { profiles } from './profiles';

/**
 * Et gavebevis på én bog (docs/DOMAIN.md, "Gavekort"). Rækken oprettes, når
 * køberen sendes til Stripe, og webhooken sætter paid_at. Workeren mailer
 * koden til modtageren på deliver_on kl. deliver_time (dansk tid) og sætter sent_at. Ved
 * indløsning sættes redeemed_by, og modtageren får kredit (credit_entries).
 * Betaler kreditten en bog, får gaven dens book_id. En gave med delivery = 'print' printer køberen selv, så den
 * sendes aldrig og har ingen modtagermail. Uden policies: kun api'en og workeren læser tabellen.
 *
 * Et gavekort udstedt fra admin (#86) har ingen Stripe-session, men en grund
 * (issue_reason). paid_at er så udstedelsen, så gyldighed, mail og indløsning
 * er som for et købt. amount er null, og det tæller ikke som omsætning.
 */
export const giftCards = pgTable(
  'gift_cards',
  {
    id: uuid().primaryKey().defaultRandom(),
    code: text().notNull().unique(),
    // Køberen. Gaven gælder stadig, hvis køberen sletter sin konto.
    purchaserId: uuid().references(() => profiles.id, { onDelete: 'set null' }),
    // Null for et gavekort udstedt fra admin.
    stripeSessionId: text().unique(),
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
    // Sider, køberen har givet med oven i bogen (GIFT_EXTRA_PAGES). Indgår i
    // kreditten for et gavekort udstedt fra admin.
    extraPages: integer().notNull().default(0),
    sentAt: timestamp({ withTimezone: true }),
    // Første gang en anden end køberen åbnede gaven på /gift/{code}.
    openedAt: timestamp({ withTimezone: true }),
    redeemedBy: uuid().references(() => profiles.id, { onDelete: 'set null' }),
    redeemedAt: timestamp({ withTimezone: true }),
    bookId: uuid()
      .unique()
      .references(() => books.id, { onDelete: 'set null' }),
    // Udstedt fra admin: af hvem og hvorfor. Noten står i admin_actions.
    issuedBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    issueReason: text().$type<GiftIssueReason>(),
    // Annulleret fra admin: sendes ikke og kan ikke indløses (410).
    cancelledAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('gift_cards_code_check', sql`${t.code} ~ '^[A-Z0-9]{6,12}$'`),
    check('gift_cards_locale_check', oneOf('locale', LocaleSchema.options)),
    check('gift_cards_delivery_check', oneOf('delivery', GiftDeliverySchema.options)),
    check('gift_cards_extra_pages_check', sql`${t.extraPages} >= 0`),
    check('gift_cards_issue_reason_check', oneOf('issue_reason', GiftIssueReasonSchema.options)),
    // Et gavekort er enten købt (Stripe) eller udstedt (grund). Grunden står
    // stadig, hvis den, der udstedte det, slettes.
    check('gift_cards_source_check', sql`${t.stripeSessionId} is not null or ${t.issueReason} is not null`),
    index('gift_cards_purchaser_idx').on(t.purchaserId),
    index('gift_cards_redeemed_by_idx').on(t.redeemedBy),
    // Workerens opslag: betalte, ikke sendte gaver, der skal på mail.
    index('gift_cards_unsent_idx')
      .on(t.deliverOn)
      .where(sql`${t.sentAt} is null and ${t.paidAt} is not null and ${t.delivery} = 'email'`),
  ],
).enableRLS();
