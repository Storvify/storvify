import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { bookOutlines, storyBibles, type Db } from '@storvify/db';
import type { Queue } from 'bullmq';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AnalyticsService } from '../analytics/analytics.service';
import { BooksService } from '../books/books.service';
import { ENQUEUE_TIMEOUT_MS, QueueUnavailableException } from '../queues/enqueue';
import { OutlineService } from './outline.service';

// Dispositionen mod en rigtig Postgres i processen, som chapters.test.ts.
// Køen er en attrap, der aldrig svarer, som BullMQ, når Redis er nede.

const OWNER_ID = '00000000-0000-4000-8000-000000000001';

let db: Db;
let service: OutlineService;
let bookId: string;
let added: Promise<void>;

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

  let onAdd = () => {};
  added = new Promise((resolve) => (onAdd = resolve));
  const queue = {
    add: () => {
      onAdd();
      return new Promise(() => {});
    },
  } as unknown as Queue;
  const books = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  service = new OutlineService(db, books, queue);
  bookId = (await books.create(OWNER_ID, { templateId: 'life-story' })).id;
  await db.insert(storyBibles).values({ bookId, status: 'approved' });
  await db.insert(bookOutlines).values({ bookId, status: 'failed' });
});

afterEach(() => {
  vi.useRealTimers();
});

it('fejler og står som fejlet, når køen ikke kan nås', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const retry = service.retry(OWNER_ID, bookId);
  const rejected = expect(retry).rejects.toBeInstanceOf(QueueUnavailableException);
  await added;
  await vi.advanceTimersByTimeAsync(ENQUEUE_TIMEOUT_MS);
  await rejected;

  expect((await service.get(OWNER_ID, bookId)).status).toBe('failed');
});
