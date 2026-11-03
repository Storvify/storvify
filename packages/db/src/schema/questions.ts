import {
  LocaleSchema,
  NarratorSchema,
  QuestionCategorySchema,
  QuestionTypeSchema,
  type Locale,
  type Narrator,
  type QuestionCategory,
  type QuestionType,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { createdAt, oneOf, updatedAt } from './columns';

/**
 * Spørgsmålsbanken, som interviewet vælger fra (docs/BOOK_PIPELINE.md). Rettes
 * kun i admin via api'en, så RLS er slået til uden policies: hverken anon eller
 * authenticated kan læse tabellen direkte.
 */
export const questions = pgTable(
  'questions',
  {
    id: uuid().primaryKey().defaultRandom(),
    text: text().notNull(),
    locale: text().$type<Locale>().notNull().default('da'),
    category: text().$type<QuestionCategory>().notNull(),
    type: text().$type<QuestionType>().notNull(),
    narrator: text().$type<Narrator>().notNull(),
    // Hvor spørgsmålet kom fra, fx 'notion-v1'. Null for spørgsmål oprettet i admin.
    source: text(),
    archivedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('questions_locale_check', oneOf('locale', LocaleSchema.options)),
    check('questions_category_check', oneOf('category', QuestionCategorySchema.options)),
    check('questions_type_check', oneOf('type', QuestionTypeSchema.options)),
    check('questions_narrator_check', oneOf('narrator', NarratorSchema.options)),
    index('questions_category_idx').on(t.category),
  ],
).enableRLS();

/** Generiske opfølgninger på opfølgningsstigen (trin 1-5). */
export const followUps = pgTable(
  'follow_ups',
  {
    id: uuid().primaryKey().defaultRandom(),
    text: text().notNull(),
    locale: text().$type<Locale>().notNull().default('da'),
    step: integer().notNull(),
    source: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('follow_ups_locale_check', oneOf('locale', LocaleSchema.options)),
    check('follow_ups_step_check', sql`${t.step} between 1 and 5`),
  ],
).enableRLS();
