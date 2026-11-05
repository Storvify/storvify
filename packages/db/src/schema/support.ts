import {
  ContactTopicSchema,
  FeedbackTopicSchema,
  LocaleSchema,
  type ContactTopic,
  type FeedbackTopic,
  type Locale,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { boolean, check, index, pgTable, smallint, text, uuid } from 'drizzle-orm/pg-core';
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
    // 1 er Svært, 5 er Rigtig godt.
    rating: smallint().notNull(),
    topics: text().array().$type<FeedbackTopic[]>().notNull().default(sql`'{}'`),
    message: text(),
    // Brugeren har sagt ja til, at vi må kontakte dem om feedbacken.
    mayContact: boolean().notNull(),
    // Sproget brugeren skrev på.
    locale: text().$type<Locale>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('feedback_created_at_idx').on(t.createdAt),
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
  },
  (t) => [
    index('contact_requests_created_at_idx').on(t.createdAt),
    check('contact_requests_topic_check', oneOf('topic', ContactTopicSchema.options)),
    check('contact_requests_locale_check', oneOf('locale', LocaleSchema.options)),
  ],
).enableRLS();
