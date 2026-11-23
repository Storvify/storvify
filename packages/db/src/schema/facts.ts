import {
  FactKindSchema,
  StoryBibleStatusSchema,
  type FactKind,
  type StoryBibleStatus,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt, oneOf, updatedAt } from './columns';

/**
 * Bogens story bible (docs/BOOK_PIPELINE.md, fase 2): én række pr. bog med
 * status, så trinnet kan fejle og startes igen. Fakta bygger på interviewets
 * svar, det mest følsomme vi har, så RLS er slået til uden policies: kun api
 * og worker læser og skriver.
 */
export const storyBibles = pgTable(
  'story_bibles',
  {
    bookId: uuid()
      .primaryKey()
      .references(() => books.id, { onDelete: 'cascade' }),
    status: text().$type<StoryBibleStatus>().notNull(),
    // Prompten, fakta blev udtrukket med (docs/DOMAIN.md: prompts versioneres).
    promptVersion: text(),
    error: text(),
    approvedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  () => [check('story_bibles_status_check', oneOf('status', StoryBibleStatusSchema.options))],
).enableRLS();

/** Et andet svar om det samme som faktum, med sit eget citat og sine svar. */
export interface StoredFactAlternative {
  value: string;
  quote: string;
  sourceMessageIds: string[];
}

/**
 * Ét faktum. source_message_ids er de svar, det kom fra, og quote er ordret
 * derfra. supported er false, når citatet ikke står i svaret; så skal
 * brugeren tjekke det. edited_at er sat, når brugeren har rettet det.
 * alternatives er andre svar om det samme, som brugeren skal vælge imellem,
 * med question som spørgsmålet og suggested som Jevs bud (0 er value).
 */
export const storyFacts = pgTable(
  'story_facts',
  {
    id: uuid().primaryKey().defaultRandom(),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    kind: text().$type<FactKind>().notNull(),
    value: text().notNull(),
    detail: text(),
    quote: text().notNull(),
    sourceMessageIds: uuid().array().notNull(),
    supported: boolean().notNull(),
    alternatives: jsonb().$type<StoredFactAlternative[]>().notNull().default([]),
    question: text(),
    suggested: smallint(),
    editedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('story_facts_book_id_idx').on(t.bookId),
    check('story_facts_kind_check', oneOf('kind', FactKindSchema.options)),
    check('story_facts_sources_check', sql`cardinality(${t.sourceMessageIds}) > 0`),
  ],
).enableRLS();
