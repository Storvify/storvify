import {
  ContactTopicSchema,
  FeedbackTopicSchema,
  LocaleSchema,
  SupportReplyStatusSchema,
  type ContactTopic,
  type FeedbackTopic,
  type Locale,
  type SupportReplyStatus,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, pgTable, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { authUsers } from 'drizzle-orm/supabase';
import { createdAt, oneOf } from './columns';

/**
 * Feedback fra hjælpesiden. Kun api'en læser og skriver, så RLS er slået til
 * uden policies. Slettes brugeren, slettes feedbacken med.
 */
export const feedback = pgTable(
  'feedback',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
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
  },
  (t) => [
    index('feedback_created_at_idx').on(t.createdAt),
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
 * Mails, vi har sendt fra admin som svar på en henvendelse eller en feedback
 * (via Brevo). Rækken gemmes, før mailen sendes, så teksten ikke går tabt, hvis
 * Brevo fejler. Følger brugeren og henvendelsen/feedbacken.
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
    status: text().$type<SupportReplyStatus>().notNull(),
    // Brevos message-id. Skal bruges til at finde tråden, når svar kommer ind (#58).
    providerMessageId: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index('support_replies_contact_request_id_idx').on(t.contactRequestId),
    index('support_replies_feedback_id_idx').on(t.feedbackId),
    check('support_replies_status_check', oneOf('status', SupportReplyStatusSchema.options)),
    check('support_replies_target_check', sql`num_nonnulls(${t.contactRequestId}, ${t.feedbackId}) = 1`),
  ],
).enableRLS();
