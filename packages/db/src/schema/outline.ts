import { OutlineStatusSchema, type OutlineProposal, type OutlineStatus } from '@storvify/shared';
import { check, integer, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt, oneOf, updatedAt } from './columns';

/**
 * Bogens disposition (docs/BOOK_PIPELINE.md, fase 3): én række pr. bog med
 * forslagene og brugerens valg. proposals valideres af OutlineProposalSchema i
 * @storvify/shared. Bygger på story bible, så RLS uden policies som den.
 */
export const bookOutlines = pgTable(
  'book_outlines',
  {
    bookId: uuid()
      .primaryKey()
      .references(() => books.id, { onDelete: 'cascade' }),
    status: text().$type<OutlineStatus>().notNull(),
    proposals: jsonb().$type<OutlineProposal[]>().notNull().default([]),
    // Indeks i proposals, sat når brugeren har valgt.
    chosen: integer(),
    promptVersion: text(),
    error: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  () => [check('book_outlines_status_check', oneOf('status', OutlineStatusSchema.options))],
).enableRLS();
