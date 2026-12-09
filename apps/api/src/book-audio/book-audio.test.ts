import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { bookChapters, books, chapterAudio, type Db } from '@storvify/db';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it } from 'vitest';
import { BooksService } from '../books/books.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { BookAudioService } from './book-audio.service';

// Start af oplæsningen mod en rigtig Postgres i processen, som
// chapters.test.ts. Køen er en attrap, der som BullMQ kun har ét job pr. id.

const OWNER_ID = '00000000-0000-4000-8000-000000000001';

let db: Db;
let service: BookAudioService;
let jobs: Map<string, { name: string; data: unknown }>;
let bookId: string;

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create role authenticated;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values ('${OWNER_ID}', 'ejer@example.com');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  await client.exec(`insert into profiles (id) values ('${OWNER_ID}')`);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;

  jobs = new Map();
  const queue = {
    add: async (name: string, data: unknown, opts: { jobId: string }) => {
      if (!jobs.has(opts.jobId)) jobs.set(opts.jobId, { name, data });
    },
  } as unknown as Queue;
  const bookService = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  service = new BookAudioService(db, bookService, queue, {} as never);
  bookId = (await bookService.create(OWNER_ID, { templateId: 'life-story' })).id;
  await db.insert(bookChapters).values(
    ['Bageriet', 'Fjorden'].map((title, index) => ({
      bookId,
      index,
      title,
      content: [{ id: 'p1', text: 'Vi flyttede til Vejle i 1964.', factIds: [] }],
      wordCount: 6,
      promptVersion: 'test',
    })),
  );
  await db
    .update(books)
    .set({ paidAt: new Date(), readAloud: 'text', stockVoice: 'mads' })
    .where(eq(books.id, bookId));
});

describe('start af oplæsningen', () => {
  it('venter på den låste tekst og læser så hvert kapitel op i ét job', async () => {
    await service.start(bookId);
    expect(await db.select().from(chapterAudio)).toEqual([]);
    expect(jobs.size).toBe(0);

    await db.update(bookChapters).set({ lockedAt: new Date() }).where(eq(bookChapters.bookId, bookId));
    await service.start(bookId);
    await service.start(bookId);

    const rows = await db.select().from(chapterAudio);
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.status === 'queued' && row.voice === 'mads')).toBe(true);
    expect([...jobs.values()]).toEqual([{ name: 'book', data: { bookId } }]);
  });
});
