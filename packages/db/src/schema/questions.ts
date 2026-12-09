import {
  FOLLOW_UP_STEPS,
  LocaleSchema,
  NarratorSchema,
  QuestionCategorySchema,
  QuestionTypeSchema,
  TOPIC_QUESTIONS,
  TranslationStatusSchema,
  type Locale,
  type Narrator,
  type QuestionCategory,
  type QuestionType,
  type TranslationStatus,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, oneOf, updatedAt } from './columns';

/**
 * Spørgsmålsbanken (docs/BOOK_PIPELINE.md). Interviewet bruger de spørgsmål,
 * der er koblet til et emne, som reservespørgsmål. Rettes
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
    // Et reservespørgsmål til et af emnets hovedspørgsmål i kataloget: emnets
    // nøgle og hovedspørgsmålets nummer (0 er det første). Interviewet viser
    // det i "Et andet spørgsmål", og et svar på det tæller som svar på
    // hovedspørgsmålet. Begge null for spørgsmål, der ikke er koblet.
    topicKey: text(),
    topicQuestion: smallint(),
    // Ledetråde til "Hvis du går i stå", når spørgsmålet er reserve (højst
    // tre, QUESTION_PROMPTS_MAX i shared). Tom for de andre.
    prompts: text().array().notNull().default(sql`'{}'`),
    archivedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('questions_locale_check', oneOf('locale', LocaleSchema.options)),
    check(
      'questions_topic_check',
      sql`(${t.topicKey} is null) = (${t.topicQuestion} is null) and ${t.topicQuestion} between 0 and ${sql.raw(String(TOPIC_QUESTIONS - 1))}`,
    ),
    index('questions_topic_key_idx').on(t.topicKey),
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
    check('follow_ups_step_check', sql`${t.step} between 1 and ${sql.raw(String(FOLLOW_UP_STEPS))}`),
  ],
).enableRLS();

// Oversættelserne af spørgsmål og opfølgninger, én række pr. sprog. Kilden er
// teksten på selve rækken; source_text er kilden, som den så ud, da
// oversættelsen blev lavet, så admin kan se, når den er forældet.
const translationColumns = () => ({
  locale: text().$type<Locale>().notNull(),
  text: text().notNull(),
  status: text().$type<TranslationStatus>().notNull(),
  sourceText: text().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const questionTranslations = pgTable(
  'question_translations',
  {
    questionId: uuid()
      .notNull()
      .references(() => questions.id, { onDelete: 'cascade' }),
    ...translationColumns(),
    // Ledetrådene på sproget, og kildens ledetråde, som de så ud ved
    // oversættelsen (som source_text).
    prompts: text().array().notNull().default(sql`'{}'`),
    sourcePrompts: text().array().notNull().default(sql`'{}'`),
  },
  (t) => [
    primaryKey({ columns: [t.questionId, t.locale] }),
    check('question_translations_locale_check', oneOf('locale', LocaleSchema.options)),
    check('question_translations_status_check', oneOf('status', TranslationStatusSchema.options)),
  ],
).enableRLS();

export const followUpTranslations = pgTable(
  'follow_up_translations',
  {
    followUpId: uuid()
      .notNull()
      .references(() => followUps.id, { onDelete: 'cascade' }),
    ...translationColumns(),
  },
  (t) => [
    primaryKey({ columns: [t.followUpId, t.locale] }),
    check('follow_up_translations_locale_check', oneOf('locale', LocaleSchema.options)),
    check('follow_up_translations_status_check', oneOf('status', TranslationStatusSchema.options)),
  ],
).enableRLS();
