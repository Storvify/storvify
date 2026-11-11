import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { interviewMessages, interviewSessions, type Db } from '@storvify/db';
import type { Queue } from 'bullmq';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, expect, it, vi } from 'vitest';
import { BooksService } from '../books/books.service';
import { InterviewService } from './interview.service';

// Gennemgangen af svarene mod en rigtig Postgres i processen, som
// books.test.ts. Køen er en attrap: transskriberingen kører i workeren.

vi.mock('varlock/env', () => ({
  ENV: { SUPABASE_URL: 'http://localhost:54321', SUPABASE_SECRET_KEY: 'test' },
}));

const OWNER_ID = '00000000-0000-4000-8000-000000000001';

let db: Db;
let bookId: string;
let sessionId: string;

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

  bookId = (await new BooksService(db, {} as Queue).create(OWNER_ID, { templateId: 'life-story' })).id;
  [{ id: sessionId }] = (await db
    .insert(interviewSessions)
    .values({ bookId })
    .returning({ id: interviewSessions.id })) as [{ id: string }];
});

// Et job, der har opbrugt sine forsøg, skal vises som fejlet. Ellers står
// svaret som "Skrives ned …" for altid, og siden spørger igen uden ende.
it('viser et lydsvar som fejlet, når transskriberingen er opgivet', async () => {
  const jobs: Record<string, 'failed' | 'waiting'> = {};
  const queue = {
    getJob: async (id: string) =>
      jobs[id] ? { isFailed: async () => jobs[id] === 'failed' } : undefined,
  } as unknown as Queue;
  const service = new InterviewService(db, new BooksService(db, {} as Queue), queue);
  const answers = await service.listAnswers(OWNER_ID, bookId);
  const topicKey = answers.topics[0]!.key;

  const [failed, waiting] = await db
    .insert(interviewMessages)
    .values([
      { sessionId, topicKey, audioPath: `${bookId}/a.webm` },
      { sessionId, topicKey, audioPath: `${bookId}/b.webm` },
    ])
    .returning({ id: interviewMessages.id });
  jobs[failed!.id] = 'failed';
  jobs[waiting!.id] = 'waiting';

  const topic = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!;
  expect(topic.answers.map((answer) => [answer.id, answer.failed])).toEqual([
    [failed!.id, true],
    [waiting!.id, false],
  ]);
});
