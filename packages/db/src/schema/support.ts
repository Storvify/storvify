import {
  ContactTopicSchema,
  FeedbackTopicSchema,
  LocaleSchema,
  SupportMessageDirectionSchema,
  SupportAttachmentMimeSchema,
  SupportMessageStatusSchema,
  SupportThreadOriginSchema,
  type ContactTopic,
  type FeedbackTopic,
  type Locale,
  type SupportAttachmentMime,
  type SupportMessageDirection,
  type SupportMessageStatus,
  type SupportThreadOrigin,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { boolean, check, type AnyPgColumn, index, integer, pgTable, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { authUsers } from 'drizzle-orm/supabase';
import { createdAt, oneOf } from './columns';

/**
 * Feedback fra hjælpesiden, eller oprettet af os ud fra en kundes besked i en
 * sag. Kun api'en læser og skriver, så RLS er slået til uden policies.
 * Slettes brugeren eller beskeden, slettes feedbacken med.
 */
export const feedback = pgTable(
  'feedback',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Null kun for feedback fra en mail-sag uden bruger.
    userId: uuid().references(() => authUsers.id, { onDelete: 'cascade' }),
    // Udgået: de fem ansigter er fjernet fra formularen. Kolonnen er valgfri nu
    // og fjernes i en senere migration (udvid, så træk sammen).
    rating: smallint(),
    topics: text().array().$type<FeedbackTopic[]>().notNull().default(sql`'{}'`),
    message: text(),
    // Brugeren har sagt ja til, at vi må kontakte dem om feedbacken.
    mayContact: boolean().notNull(),
    // Sproget brugeren skrev på.
    locale: text().$type<Locale>().notNull(),
    createdAt: createdAt(),
    // Sat, når en af os har åbnet den i admin. Null tæller som ulæst.
    readAt: timestamp({ withTimezone: true }),
    // Kundens besked i en sag, som en af os har lavet feedbacken ud fra. Unik,
    // så en besked kun bliver til én feedback.
    sourceMessageId: uuid()
      .unique()
      .references((): AnyPgColumn => supportMessages.id, { onDelete: 'cascade' }),
    // Den af os, der oprettede den. Null for feedback fra appen.
    createdBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    // Sat, når en af os har arkiveret den. Arkiveret feedback tæller ikke med
    // i tallene, emnerne eller ulæste og vises kun under Arkiveret.
    archivedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index('feedback_created_at_idx').on(t.createdAt),
    check('feedback_owner_check', sql`${t.userId} is not null or ${t.sourceMessageId} is not null`),
    // Rate-limit tæller brugerens rækker den seneste time.
    index('feedback_user_id_created_at_idx').on(t.userId, t.createdAt),
    check('feedback_rating_check', sql`${t.rating} between 1 and 5`),
    check(
      'feedback_topics_check',
      sql.raw(`topics <@ array[${FeedbackTopicSchema.options.map((v) => `'${v}'`).join(', ')}]::text[]`),
    ),
    check('feedback_locale_check', oneOf('locale', LocaleSchema.options)),
  ],
).enableRLS();

/** Henvendelser fra "Skriv til os". Vi svarer på email. */
export const contactRequests = pgTable(
  'contact_requests',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Sagsnummer i admin og i emnet på vores svar ("Din henvendelse #1042").
    number: integer().notNull().unique().generatedAlwaysAsIdentity({ startWith: 1001 }),
    userId: uuid()
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    email: text().notNull(),
    topic: text().$type<ContactTopic>().notNull(),
    message: text().notNull(),
    // Vi svarer på det sprog, brugeren skrev på.
    locale: text().$type<Locale>().notNull(),
    createdAt: createdAt(),
    // Status i admin: ny (begge null), læst, besvaret.
    readAt: timestamp({ withTimezone: true }),
    handledAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index('contact_requests_created_at_idx').on(t.createdAt),
    index('contact_requests_user_id_created_at_idx').on(t.userId, t.createdAt),
    check('contact_requests_topic_check', oneOf('topic', ContactTopicSchema.options)),
    check('contact_requests_locale_check', oneOf('locale', LocaleSchema.options)),
  ],
).enableRLS();

/**
 * Udfaset: afløst af support_threads og support_messages (migration 0023
 * flyttede rækkerne). Tabellen fjernes i en senere migration (udvid, så træk
 * sammen).
 */
export const supportReplies = pgTable(
  'support_replies',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    // Præcis én af de to er sat.
    contactRequestId: uuid().references(() => contactRequests.id, { onDelete: 'cascade' }),
    feedbackId: uuid().references(() => feedback.id, { onDelete: 'cascade' }),
    toEmail: text().notNull(),
    subject: text().notNull(),
    body: text().notNull(),
    // Den af os, der sendte den. Bliver stående, hvis medarbejderen slettes.
    sentBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    status: text().notNull(),
    // Brevos message-id. Skal bruges til at finde tråden, når svar kommer ind (#58).
    providerMessageId: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index('support_replies_contact_request_id_idx').on(t.contactRequestId),
    index('support_replies_feedback_id_idx').on(t.feedbackId),
    check('support_replies_status_check', oneOf('status', ['sending', 'sent', 'failed'])),
    check('support_replies_target_check', sql`num_nonnulls(${t.contactRequestId}, ${t.feedbackId}) = 1`),
  ],
).enableRLS();

/**
 * En tråd med en kunde: en henvendelse fra "Skriv til os", vores svar på en
 * feedback, eller en mail sendt direkte til support@. Kun api'en læser og
 * skriver, så RLS er slået til uden policies.
 */
export const supportThreads = pgTable(
  'support_threads',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Sagsnummer i admin og i emnet. "By default", så migrationen kunne give
    // de gamle henvendelser deres nummer med.
    number: integer().notNull().unique().generatedByDefaultAsIdentity({ startWith: 1001 }),
    origin: text().$type<SupportThreadOrigin>().notNull(),
    customerEmail: text().notNull(),
    customerName: text(),
    // Sat, når mailen matcher en bruger. Slettes brugeren, slettes tråden.
    userId: uuid().references(() => authUsers.id, { onDelete: 'cascade' }),
    contactRequestId: uuid()
      .unique()
      .references(() => contactRequests.id, { onDelete: 'cascade' }),
    feedbackId: uuid()
      .unique()
      .references(() => feedback.id, { onDelete: 'cascade' }),
    subject: text().notNull(),
    // Kundens sprog, når vi kender det (fra appen).
    locale: text().$type<Locale>(),
    // Står i reply-adressen support+<token>@storvify.com. Uigennemsigtigt, så
    // ingen kan gætte sig til en andens tråd.
    replyToken: text().notNull().unique(),
    createdAt: createdAt(),
    lastMessageAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    // Status i admin: ny (begge null), læst, besvaret. Et nyt svar fra kunden
    // nulstiller begge.
    readAt: timestamp({ withTimezone: true }),
    handledAt: timestamp({ withTimezone: true }),
    // Sat, når vi lukker sagen i admin. En ny besked åbner den igen.
    closedAt: timestamp({ withTimezone: true }),
    // Sidst kunden åbnede sagen i appen. Nyere svar fra os vises som ulæste.
    customerReadAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index('support_threads_last_message_at_idx').on(t.lastMessageAt),
    index('support_threads_customer_email_idx').on(t.customerEmail),
    check('support_threads_origin_check', oneOf('origin', SupportThreadOriginSchema.options)),
    check('support_threads_locale_check', sql`${t.locale} is null or ${oneOf('locale', LocaleSchema.options)}`),
    check('support_threads_reply_token_check', sql`${t.replyToken} ~ '^[a-z0-9]{12}$'`),
  ],
).enableRLS();

/** En besked i en tråd: kundens (ind) eller vores (ud, sendt via Brevo). */
export const supportMessages = pgTable(
  'support_messages',
  {
    id: uuid().primaryKey().defaultRandom(),
    threadId: uuid()
      .notNull()
      .references(() => supportThreads.id, { onDelete: 'cascade' }),
    direction: text().$type<SupportMessageDirection>().notNull(),
    status: text().$type<SupportMessageStatus>().notNull(),
    fromEmail: text().notNull(),
    fromName: text(),
    subject: text().notNull(),
    // Hele teksten, også citatet. Admin viser kun det nye.
    body: text().notNull(),
    html: text(),
    // Den af os, der sendte en udgående besked.
    sentBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    // Message-ID uden vinkelparenteser. Indgående: fra mailen (gør modtagelsen
    // idempotent). Udgående: Brevos, så svar kan findes via In-Reply-To. Null,
    // indtil Brevo har taget imod mailen.
    messageId: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index('support_messages_thread_id_created_at_idx').on(t.threadId, t.createdAt),
    uniqueIndex('support_messages_message_id_idx').on(t.messageId),
    check('support_messages_direction_check', oneOf('direction', SupportMessageDirectionSchema.options)),
    check('support_messages_status_check', oneOf('status', SupportMessageStatusSchema.options)),
  ],
).enableRLS();

/**
 * En fil, kunden har vedhæftet en besked i sin sag. Filen ligger i den private
 * bucket support-attachments som `{trådId}/{id}`. message_id er null, fra
 * filen er uploadet, til beskeden sendes; retention-jobbet sletter dem, der
 * aldrig blev sendt, og filer uden række.
 */
export const supportAttachments = pgTable(
  'support_attachments',
  {
    id: uuid().primaryKey().defaultRandom(),
    threadId: uuid()
      .notNull()
      .references(() => supportThreads.id, { onDelete: 'cascade' }),
    messageId: uuid().references(() => supportMessages.id, { onDelete: 'cascade' }),
    // Filnavnet, som kunden havde det.
    name: text().notNull(),
    mimeType: text().$type<SupportAttachmentMime>().notNull(),
    size: integer().notNull(),
    storagePath: text().notNull().unique(),
    createdAt: createdAt(),
  },
  (t) => [
    index('support_attachments_thread_id_idx').on(t.threadId),
    index('support_attachments_message_id_idx').on(t.messageId),
    check('support_attachments_mime_type_check', oneOf('mime_type', SupportAttachmentMimeSchema.options)),
  ],
).enableRLS();
