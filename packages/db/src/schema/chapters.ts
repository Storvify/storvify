import {
  WritingStatusSchema,
  type ChapterIssue,
  type Paragraph,
  type WritingStatus,
} from '@storvify/shared';
import { check, integer, jsonb, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt, oneOf, updatedAt } from './columns';

/**
 * Skrivningen af en bog (docs/BOOK_PIPELINE.md, fase 4): én række pr. bog med
 * status og skrivebriefen, så et job, der stopper, kan fortsætte uden at lave
 * briefen igen. Bygger på svarene, så RLS uden policies.
 */
export const bookWritings = pgTable(
  'book_writings',
  {
    bookId: uuid()
      .primaryKey()
      .references(() => books.id, { onDelete: 'cascade' }),
    status: text().$type<WritingStatus>().notNull(),
    // Skrivebriefen fra Opus (stemme, vendinger, tone, kapitlernes rolle og ordtal).
    brief: jsonb(),
    error: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  () => [check('book_writings_status_check', oneOf('status', WritingStatusSchema.options))],
).enableRLS();

/**
 * Ét kapitel. content er afsnit med id og fakta-id'er (ParagraphSchema), så
 * faktatjek, editor, PDF og lyd peger på de samme afsnit. issues er fundene
 * fra kodetjekket (fase 5a). Teksten låses før lyd (locked_at).
 */
export const bookChapters = pgTable(
  'book_chapters',
  {
    id: uuid().primaryKey().defaultRandom(),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    index: integer().notNull(),
    title: text().notNull(),
    content: jsonb().$type<Paragraph[]>().notNull(),
    issues: jsonb().$type<ChapterIssue[]>().notNull().default([]),
    wordCount: integer().notNull(),
    version: integer().notNull().default(1),
    promptVersion: text().notNull(),
    lockedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique('book_chapters_book_index_unique').on(t.bookId, t.index)],
).enableRLS();
