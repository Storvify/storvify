import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { bookChapters, bookOutlines, books, bookWritings, type Db } from '@storvify/db';
import type { Job } from 'bullmq';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, expect, it, vi } from 'vitest';
import { sendBookMail } from '../mail/book-mail';
import { WritingProcessor } from './writing.processor';

// Mailen om smagsprøven mod en rigtig Postgres i processen. AI-kaldene er attrapper.
vi.mock('varlock/env', () => ({ ENV: {} }));
vi.mock('../ai/jev', () => ({}));
vi.mock('../supabase/supabase', () => ({ supabase: {} }));
vi.mock('../mail/book-mail', () => ({ sendBookMail: vi.fn() }));
vi.mock('../ai/budget', async (original) => ({
  ...(await original<typeof import('../ai/budget')>()),
  bookAiHooks: () => ({}),
}));
vi.mock('../ai/steps', async (original) => ({
  ...(await original<typeof import('../ai/steps')>()),
  writeChapter: async () => ({
    paragraphs: [{ id: 'p1', text: 'Vi flyttede til Vejle.', factIds: [] }],
    promptVersion: 'test',
  }),
}));
vi.mock('../ai/review', () => ({
  polishChapter: async (_: unknown, input: { paragraphs: unknown[] }) => ({ paragraphs: input.paragraphs, issues: [] }),
  readBook: async (_: unknown, input: { chapters: { content: unknown }[] }) => ({
    chapters: input.chapters.map((chapter) => chapter.content),
    changed: new Set(),
  }),
  factCheck: async () => [],
}));

const OWNER_ID = '00000000-0000-4000-8000-000000000001';

let db: Db;
let writing: WritingProcessor;

beforeEach(async () => {
  vi.clearAllMocks();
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
  writing = new WritingProcessor(db, { publish: vi.fn() } as never);
});

// En bog, hvis disposition med to kapitler er valgt.
async function chosenBook(paidAt: Date | null): Promise<Job> {
  const [book] = await db
    .insert(books)
    .values({ creatorId: OWNER_ID, title: 'Mit liv', template: 'life-story', language: 'da', paidAt })
    .returning({ id: books.id });
  const bookId = book!.id;
  await db.insert(bookOutlines).values({
    bookId,
    status: 'chosen',
    chosen: 0,
    proposals: [
      {
        style: 'chronological',
        title: 'Mit liv',
        description: '',
        chapters: ['Bageriet', 'Fjorden'].map((title) => ({ title, summary: '', factIds: [] })),
      },
    ],
  });
  await db.insert(bookWritings).values({
    bookId,
    status: 'writing',
    brief: { voice: '', phrases: [], tone: '', chapters: [] },
  });
  return { data: { bookId }, attemptsMade: 0, opts: { attempts: 3 } } as unknown as Job;
}

it('en ubetalt bog giver én mail, når kapitel 1 er skrevet, også når jobbet køres igen', async () => {
  const job = await chosenBook(null);
  await writing.process(job);
  await writing.process(job);
  expect(await db.select().from(bookChapters)).toHaveLength(1);
  expect(vi.mocked(sendBookMail).mock.calls.map((call) => call[2])).toEqual(['sample']);
});

it('en betalt bog får ikke mailen om smagsprøven', async () => {
  await writing.process(await chosenBook(new Date()));
  expect(vi.mocked(sendBookMail).mock.calls.map((call) => call[2])).toEqual(['written']);
});
