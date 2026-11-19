import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { BadRequestException } from '@nestjs/common';
import { interviewMessages, interviewSessions, topicFollowUps, type Db } from '@storvify/db';
import type { Queue } from 'bullmq';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, expect, it, vi } from 'vitest';
import { BooksService } from '../books/books.service';
import { AnalyticsService } from '../analytics/analytics.service';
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

  bookId = (await new BooksService(db, {} as Queue, new AnalyticsService(db, null)).create(OWNER_ID, { templateId: 'life-story' })).id;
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
  const service = new InterviewService(db, new BooksService(db, {} as Queue, new AnalyticsService(db, null)), queue, {} as Queue);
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

// Køen for nye spørgsmål er en attrap: workeren skriver dem.
const followUpQueue = { add: async () => undefined } as unknown as Queue;

// Spørgsmålet er kontekst for svaret, så det skal følge svaret, og det skal
// ikke tilbydes igen.
it('et svar på et opfølgende spørgsmål gør spørgsmålet besvaret og vises med det', async () => {
  const service = new InterviewService(
    db,
    new BooksService(db, {} as Queue, new AnalyticsService(db, null)),
    {} as Queue,
    followUpQueue,
  );
  const topicKey = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!.key;
  const [question] = await db
    .insert(topicFollowUps)
    .values({ bookId, topicKey, kind: 'deeper', text: 'Hvem var med den dag i bageriet?' })
    .returning({ id: topicFollowUps.id });

  await service.saveText(OWNER_ID, bookId, {
    topicKey,
    text: 'Det var min bror Poul.',
    followUpId: question!.id,
  });

  const [row] = await db.select({ status: topicFollowUps.status }).from(topicFollowUps);
  expect(row!.status).toBe('answered');
  const topic = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!;
  expect(topic.answers.map((answer) => answer.question)).toEqual([
    'Hvem var med den dag i bageriet?',
  ]);
});

it('et opfølgende spørgsmål fra et andet emne afvises', async () => {
  const service = new InterviewService(
    db,
    new BooksService(db, {} as Queue, new AnalyticsService(db, null)),
    {} as Queue,
    followUpQueue,
  );
  const [first, second] = (await service.listAnswers(OWNER_ID, bookId)).topics;
  const [question] = await db
    .insert(topicFollowUps)
    .values({ bookId, topicKey: second!.key, kind: 'deeper', text: 'Hvem var med?' })
    .returning({ id: topicFollowUps.id });

  await expect(
    service.saveText(OWNER_ID, bookId, {
      topicKey: first!.key,
      text: 'Noget helt andet.',
      followUpId: question!.id,
    }),
  ).rejects.toBeInstanceOf(BadRequestException);
});
