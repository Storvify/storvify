import {
  MemoryGapsStatusSchema,
  type GapQuestion,
  type MemoryGapsStatus,
} from '@storvify/shared';
import { check, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt, oneOf, updatedAt } from './columns';

/**
 * Hullerne i en Fortæl frit-bog (docs/BOOK_PIPELINE.md, fase 1b): én række
 * pr. bog med status, så trinnet kan fejle og startes igen, og de få
 * spørgsmål, AI'en foreslår. Spørgsmålene bygger på minderne, så RLS er slået
 * til uden policies: kun api og worker læser og skriver.
 */
export const memoryGaps = pgTable(
  'memory_gaps',
  {
    bookId: uuid()
      .primaryKey()
      .references(() => books.id, { onDelete: 'cascade' }),
    status: text().$type<MemoryGapsStatus>().notNull(),
    questions: jsonb().$type<GapQuestion[]>().notNull().default([]),
    // Prompterne, spørgsmålene blev lavet med (docs/DOMAIN.md: prompts versioneres).
    promptVersion: text(),
    error: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  () => [check('memory_gaps_status_check', oneOf('status', MemoryGapsStatusSchema.options))],
).enableRLS();
