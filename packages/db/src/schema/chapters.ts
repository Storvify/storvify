import {
  ChapterRequestActionSchema,
  ChapterRequestStatusSchema,
  OPEN_REQUEST_STATUSES,
  WritingStatusSchema,
  type ChapterRequestAction,
  type ChapterRequestStatus,
  type ChapterIssue,
  type Paragraph,
  type WritingStatus,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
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

/**
 * Et ønske om en ændring i ét kapitel under gennemlæsningen (#17). Jev vælger
 * handling og afsnit, Opus omskriver dem, og forslaget (paragraphs, kun de
 * ændrede afsnit) venter på Behold eller Fortryd. base_version er kapitlets
 * version, da ønsket blev sendt, så et forældet forslag ikke kan beholdes.
 * Lyden fra et indtalt ønske slettes, når den er transskriberet. Højst ét
 * åbent ønske pr. kapitel.
 */
export const chapterRequests = pgTable(
  'chapter_requests',
  {
    id: uuid().primaryKey().defaultRandom(),
    chapterId: uuid()
      .notNull()
      .references(() => bookChapters.id, { onDelete: 'cascade' }),
    input: text().$type<'text' | 'audio'>().notNull(),
    wish: text(),
    // Det afsnit, brugeren markerede; null, når ønsket gælder hele kapitlet.
    paragraphId: text(),
    audioPath: text(),
    audioDurationMs: integer(),
    status: text().$type<ChapterRequestStatus>().notNull().default('pending'),
    action: text().$type<ChapterRequestAction>(),
    paragraphs: jsonb().$type<Paragraph[]>(),
    issues: jsonb().$type<ChapterIssue[]>().notNull().default([]),
    baseVersion: integer().notNull(),
    error: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('chapter_requests_input_check', oneOf('input', ['text', 'audio'])),
    check('chapter_requests_status_check', oneOf('status', ChapterRequestStatusSchema.options)),
    check('chapter_requests_action_check', oneOf('action', ChapterRequestActionSchema.options)),
    uniqueIndex('chapter_requests_open_unique')
      .on(t.chapterId)
      .where(sql.raw(`status in (${OPEN_REQUEST_STATUSES.map((s) => `'${s}'`).join(', ')})`)),
  ],
).enableRLS();
