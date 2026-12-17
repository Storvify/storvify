import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { BadRequestException, HttpException } from '@nestjs/common';
import {
  aiUsage,
  followUpReports,
  followUpThresholds,
  interviewMessages,
  interviewSessions,
  questions,
  topicFollowUps,
  type Db,
} from '@storvify/db';
import { InterviewAnswerSchema, topicEnoughMinutes, WORDS_PER_MINUTE } from '@storvify/shared';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BooksService } from '../books/books.service';
import { AnalyticsService } from '../analytics/analytics.service';
import type { Supabase } from '../db/db.module';
import { AdminFollowUpsService } from './admin-follow-ups.service';
import { DICTATIONS_PER_HOUR, InterviewService } from './interview.service';

// Gennemgangen af svarene mod en rigtig Postgres i processen, som
// books.test.ts. Køen er en attrap: transskriberingen kører i workeren.

vi.mock('varlock/env', () => ({
  ENV: {
    ELEVENLABS_API_KEY: 'test',
  },
}));

// Lyden lægges i Storage, før svaret gemmes. Her er Storage en attrap.
const upload = vi.fn(async () => ({ error: null }));
const supabase = {
  storage: { from: () => ({ upload, remove: async () => ({}) }) },
} as unknown as Supabase;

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
  const service = new InterviewService(db, new BooksService(db, {} as Queue, new AnalyticsService(db, null)), queue, {} as Queue, supabase);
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

// Uden Redis svarer køen aldrig. Svaret er gemt, så kaldet må ikke hænge:
// ellers beholder appen optagelsen som kladde, mens overblikket viser emnet
// som fortalt, og "Dine svar" kan ikke åbnes.
it('svar gemmes og vises, selv om køen ikke svarer', async () => {
  const silent = {
    add: () => new Promise(() => undefined),
    getJob: () => new Promise(() => undefined),
  } as unknown as Queue;
  const service = new InterviewService(
    db,
    new BooksService(db, {} as Queue, new AnalyticsService(db, null)),
    silent,
    silent,
    supabase,
  );
  const topicKey = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!.key;

  await service.saveText(OWNER_ID, bookId, { topicKey, text: 'Vi boede i Ribe.' });
  await service.saveAudio(
    OWNER_ID,
    bookId,
    { topicKey, durationMs: 5_000 },
    'audio/webm',
    Buffer.from('lyd'),
  );

  const topic = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!;
  expect(topic.answers.map((answer) => [answer.kind, answer.text, answer.failed])).toEqual([
    ['text', 'Vi boede i Ribe.', false],
    ['voice', null, false],
  ]);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// Diktering må kun give teksten tilbage: lyden gemmes ikke, og der bliver
// ikke noget svar, før brugeren selv gemmer teksten.
it('diktering giver teksten tilbage uden at gemme lyd eller svar', async () => {
  const scribe = vi.fn(async () => Response.json({ text: ' Vi boede i Ribe. ' }));
  vi.stubGlobal('fetch', scribe);
  upload.mockClear();
  const service = new InterviewService(
    db,
    new BooksService(db, {} as Queue, new AnalyticsService(db, null)),
    {} as Queue,
    {} as Queue,
    supabase,
  );

  const result = await service.dictate(
    OWNER_ID,
    bookId,
    { durationMs: 5_000 },
    'audio/webm',
    Buffer.from('lyd'),
  );

  expect(result).toEqual({ text: 'Vi boede i Ribe.' });
  expect(scribe).toHaveBeenCalledOnce();
  expect(upload).not.toHaveBeenCalled();
  expect(await db.select().from(interviewMessages)).toEqual([]);
  expect((await db.select({ step: aiUsage.step }).from(aiUsage)).map((r) => r.step)).toEqual([
    'dictation',
  ]);
});

// Hver diktering koster et kald til Scribe. Loftet gælder brugeren på tværs
// af bøgerne, så en ny bog ikke giver en ny kvote.
it('en bruger kan højst diktere DICTATIONS_PER_HOUR gange i timen', async () => {
  const scribe = vi.fn(async () => Response.json({ text: 'Vi boede i Ribe.' }));
  vi.stubGlobal('fetch', scribe);
  const books = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  const otherBook = (await books.create(OWNER_ID, { templateId: 'life-story' })).id;
  await db.insert(aiUsage).values(
    Array.from({ length: DICTATIONS_PER_HOUR }, () => ({
      bookId: otherBook,
      step: 'dictation' as const,
      model: 'scribe_v2',
      inputTokens: 0,
      outputTokens: 0,
      cost: '0',
    })),
  );
  const service = new InterviewService(db, books, {} as Queue, {} as Queue, supabase);

  await expect(
    service.dictate(OWNER_ID, bookId, { durationMs: 5_000 }, 'audio/webm', Buffer.from('lyd')),
  ).rejects.toBeInstanceOf(HttpException);
  expect(scribe).not.toHaveBeenCalled();
});

// Køen for nye spørgsmål er en attrap: workeren skriver dem.
const followUpQueue = { add: async () => undefined } as unknown as Queue;

// #110: forlader man interviewet, mens et svar gemmes, og gemmer igen, sender
// appen det samme svar to gange, også samtidig. Det må kun stå der én gang.
it('det samme svar sendt to gange giver kun ét svar', async () => {
  const service = new InterviewService(
    db,
    new BooksService(db, {} as Queue, new AnalyticsService(db, null)),
    { add: async () => undefined, getJob: async () => ({ isFailed: async () => false }) } as unknown as Queue,
    followUpQueue,
    supabase,
  );
  const topicKey = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!.key;
  const text = { topicKey, text: 'Vi boede i Ribe.', questionIndex: 0 };
  const audio = (): Promise<unknown> =>
    service.saveAudio(OWNER_ID, bookId, { topicKey, durationMs: 5_000 }, 'audio/webm', Buffer.from('lyd'));

  await Promise.all([service.saveText(OWNER_ID, bookId, text), service.saveText(OWNER_ID, bookId, text)]);
  await Promise.all([audio(), audio()]);
  await audio();

  const topic = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!;
  expect(topic.answers.map((answer) => answer.kind)).toEqual(['text', 'voice']);
});

// Et lydsvars id regnes ud fra lyden. Appen og workeren tjekker det med
// z.uuid(), så et id med forkert variantciffer gav "Dit svar blev ikke gemt",
// selvom svaret var gemt, og svaret blev aldrig skrevet ned.
it('et lydsvar får et id, appen og workeren godtager', async () => {
  const service = new InterviewService(
    db,
    new BooksService(db, {} as Queue, new AnalyticsService(db, null)),
    { add: async () => undefined } as unknown as Queue,
    followUpQueue,
    supabase,
  );
  const topicKey = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!.key;

  for (let i = 0; i < 10; i++) {
    const saved = await service.saveAudio(
      OWNER_ID,
      bookId,
      { topicKey, durationMs: 5_000 },
      'audio/webm',
      Buffer.from(`lyd ${i}`),
    );
    expect(InterviewAnswerSchema.safeParse(saved).success).toBe(true);
  }
});

// Spørgsmålet er kontekst for svaret, så det skal følge svaret, og det skal
// ikke tilbydes igen.
it('et svar på et opfølgende spørgsmål gør spørgsmålet besvaret og vises med det', async () => {
  const service = new InterviewService(
    db,
    new BooksService(db, {} as Queue, new AnalyticsService(db, null)),
    {} as Queue,
    followUpQueue,
    supabase,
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
  expect(topic.answers.map((answer) => answer.followUp)).toEqual([
    { id: question!.id, kind: 'deeper', text: 'Hvem var med den dag i bageriet?', prompts: [] },
  ]);
});

// Et reservespørgsmål står i stedet for hovedspørgsmålet, det er reserve til,
// så emnet kommer videre, og bogen skal vide, hvad der blev spurgt om.
it('et svar på et reservespørgsmål tæller som svar på hovedspørgsmålet og vises med reservespørgsmålet', async () => {
  const service = new InterviewService(
    db,
    new BooksService(db, {} as Queue, new AnalyticsService(db, null)),
    {} as Queue,
    followUpQueue,
    supabase,
  );
  const topicKey = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!.key;
  const [reserve] = await db
    .insert(questions)
    .values({
      text: 'Havde du et kæledyr?',
      category: 'childhood',
      type: 'person',
      narrator: 'self',
      topicKey,
      topicQuestion: 1,
    })
    .returning({ id: questions.id });

  await service.saveText(OWNER_ID, bookId, {
    topicKey,
    text: 'Vi havde en hund, der hed Bolle.',
    reserveQuestionId: reserve!.id,
  });

  const topic = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!;
  expect(topic.answers.map((answer) => [answer.questionIndex, answer.reserve])).toEqual([
    [1, { id: reserve!.id, text: 'Havde du et kæledyr?' }],
  ]);
});

// Et reservespørgsmål har sine egne ledetråde under "Hvis du går i stå", på
// det sprog, interviewet vises på.
it('et reservespørgsmål kommer med sine ledetråde på interviewets sprog', async () => {
  const books = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  // En bog med tre faste hovedspørgsmål pr. emne ("Ét kapitel af livet").
  const bookId = (await books.create(OWNER_ID, { templateId: 'one-chapter', topics: { mode: 'custom', topics: ['childhood'] } })).id;
  const book = await books.getAsCreator(OWNER_ID, bookId);
  vi.spyOn(books, 'getAsCreator').mockResolvedValue({
    ...book,
    progress: { ...book.progress, stage: 'interview' },
  });
  const topicKey = (await books.getStory(OWNER_ID, bookId)).topics[0]!.key;
  const [reserve] = await db
    .insert(questions)
    .values({
      text: 'Havde du et kæledyr?',
      category: 'childhood',
      type: 'person',
      narrator: 'self',
      topicKey,
      topicQuestion: 1,
      prompts: ['Hvad hed dyret?', 'Hvem gav det mad?'],
    })
    .returning({ id: questions.id });
  await db.insert(schema.questionTranslations).values({
    questionId: reserve!.id,
    locale: 'en',
    text: 'Did you have a pet?',
    prompts: ['What was it called?', 'Who fed it?'],
    status: 'machine',
    sourceText: 'Havde du et kæledyr?',
  });

  const reserves = async (locale: 'da' | 'en') =>
    (await books.getStory(OWNER_ID, bookId, locale)).topics[0]!.mainQuestions[1]!.reserves;
  expect(await reserves('da')).toEqual([
    { id: reserve!.id, text: 'Havde du et kæledyr?', prompts: ['Hvad hed dyret?', 'Hvem gav det mad?'] },
  ]);
  expect(await reserves('en')).toEqual([
    { id: reserve!.id, text: 'Did you have a pet?', prompts: ['What was it called?', 'Who fed it?'] },
  ]);
});

// Hovedspørgsmålene stilles i rækkefølge. De opfølgende spørgsmål kommer først,
// når emnets hovedspørgsmål er besvaret, så de aldrig står imellem dem.
it('opfølgende spørgsmål vises først efter hovedspørgsmålene og kun, når emnet mangler indhold', async () => {
  const books = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  // En bog med tre faste hovedspørgsmål pr. emne ("Ét kapitel af livet").
  const bookId = (await books.create(OWNER_ID, { templateId: 'one-chapter', topics: { mode: 'custom', topics: ['childhood'] } })).id;
  const book = await books.getAsCreator(OWNER_ID, bookId);
  vi.spyOn(books, 'getAsCreator').mockResolvedValue({
    ...book,
    progress: { ...book.progress, stage: 'interview' },
  });
  const service = new InterviewService(db, books, {} as Queue, followUpQueue, supabase);
  const first = async () => (await books.getStory(OWNER_ID, bookId)).topics[0]!;
  const { key: topicKey, mainQuestions } = await first();
  await db.insert(topicFollowUps).values({ bookId, topicKey, kind: 'deeper', text: 'Hvem var med?' });

  await service.saveText(OWNER_ID, bookId, { topicKey, text: 'Vi boede i Ribe.', questionIndex: 0 });
  expect((await first()).followUps).toEqual([]);

  for (const questionIndex of mainQuestions.keys()) {
    if (questionIndex > 0) await service.saveText(OWNER_ID, bookId, { topicKey, text: 'Mere.', questionIndex });
  }
  expect((await first()).followUps.map((question) => question.text)).toEqual(['Hvem var med?']);

  // Er der fortalt nok under emnet til bogen, vises de ikke.
  const goal = topicEnoughMinutes(book.templateId, (await books.getStory(OWNER_ID, bookId)).topics.length, book.extraPages);
  const enough = Array.from({ length: Math.ceil(goal * WORDS_PER_MINUTE) }, () => 'ord').join(' ');
  await service.saveText(OWNER_ID, bookId, { topicKey, text: enough, questionIndex: 0 });
  expect((await first()).followUps).toEqual([]);
});

// Et åbent emne ("Hele mit liv" version 3) har ét hovedspørgsmål, man
// fortæller frit til. De opfølgende spørgsmål er emnets næste trin, så de
// vises også, når der er fortalt nok under emnet; ellers ventede interviewet
// på et spørgsmål, der aldrig kom.
it('i et åbent emne kommer de opfølgende spørgsmål efter det åbne svar, uanset hvor meget der er fortalt', async () => {
  const books = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  await db.update(schema.books).set({ templateVersion: 3 }).where(eq(schema.books.id, bookId));
  const book = await books.getAsCreator(OWNER_ID, bookId);
  vi.spyOn(books, 'getAsCreator').mockResolvedValue({
    ...book,
    progress: { ...book.progress, stage: 'interview' },
  });
  const service = new InterviewService(db, books, {} as Queue, followUpQueue, supabase);
  const first = async () => (await books.getStory(OWNER_ID, bookId)).topics[0]!;
  const { key: topicKey, mainQuestions, followUpMinutes } = await first();
  expect(mainQuestions).toHaveLength(1);
  expect(followUpMinutes).toBe(5);
  await db.insert(topicFollowUps).values({ bookId, topicKey, kind: 'deeper', text: 'Hvem var med?' });
  expect((await first()).followUps).toEqual([]);

  const goal = topicEnoughMinutes(book.templateId, (await books.getStory(OWNER_ID, bookId)).topics.length, book.extraPages);
  const enough = Array.from({ length: Math.ceil(goal * WORDS_PER_MINUTE) }, () => 'ord').join(' ');
  await service.saveText(OWNER_ID, bookId, { topicKey, text: enough, questionIndex: 0 });
  expect((await first()).followUps.map((question) => question.text)).toEqual(['Hvem var med?']);
});

// Dine svar viser "Opdateret" ved et afsnit, brugeren har rettet, så man kan
// se, hvad der er ens egen rettelse.
it('et rettet svar vises som opdateret, et urørt svar gør ikke', async () => {
  const books = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  // Svar kan kun rettes i interviewet. En ny bog står i opsætningen, så den
  // sættes i interviewet her i stedet for at gå hele opsætningen igennem.
  const book = await books.getAsCreator(OWNER_ID, bookId);
  vi.spyOn(books, 'getAsCreator').mockResolvedValue({
    ...book,
    progress: { ...book.progress, stage: 'interview' },
  });
  const service = new InterviewService(db, books, {} as Queue, followUpQueue, supabase);
  const topicKey = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!.key;
  const edited = await service.saveText(OWNER_ID, bookId, { topicKey, text: 'Vi boede i Ribe.' });
  await service.saveText(OWNER_ID, bookId, { topicKey, text: 'Far var bager.' });

  await service.updateAnswer(OWNER_ID, bookId, edited.id, { text: 'Vi boede uden for Ribe.' });

  const topic = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!;
  expect(topic.answers.map((answer) => [answer.text, answer.editedAt !== null])).toEqual([
    ['Vi boede uden for Ribe.', true],
    ['Far var bager.', false],
  ]);
});

// Volapyk-tjekket markerer de svar, vi ikke kunne læse, da bogen skulle gøres
// klar. Markeringen skal væk, så snart fortælleren har rettet svaret.
it('et svar, vi ikke kunne læse, er markeret, til det er rettet', async () => {
  const books = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  const book = await books.getAsCreator(OWNER_ID, bookId);
  vi.spyOn(books, 'getAsCreator').mockResolvedValue({
    ...book,
    progress: { ...book.progress, stage: 'interview' },
  });
  const service = new InterviewService(db, books, {} as Queue, followUpQueue, supabase);
  const topicKey = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!.key;
  const filler = await service.saveText(OWNER_ID, bookId, { topicKey, text: 'Lorem ipsum dolor.' });
  await service.saveText(OWNER_ID, bookId, { topicKey, text: 'Far var bager.' });
  await db
    .update(interviewMessages)
    .set({ unclearAt: new Date() })
    .where(eq(interviewMessages.id, filler.id));
  const unclear = async () =>
    (await service.listAnswers(OWNER_ID, bookId)).topics[0]!.answers.map((a) => a.unclear);
  expect(await unclear()).toEqual([true, false]);

  await service.updateAnswer(OWNER_ID, bookId, filler.id, { text: 'Vi boede i Ribe.' });

  expect(await unclear()).toEqual([false, false]);
});

// Opfølgende spørgsmål bygger på svarene. Rettes eller slettes et svar, skal
// de laves om, ellers spørger de til noget, der ikke står der mere.
it('en rettelse og en sletning af et svar lægger nye spørgsmål til emnet i kø', async () => {
  const books = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  const book = await books.getAsCreator(OWNER_ID, bookId);
  vi.spyOn(books, 'getAsCreator').mockResolvedValue({
    ...book,
    progress: { ...book.progress, stage: 'interview' },
  });
  const jobs: unknown[] = [];
  const queue = {
    add: async (_name: string, data: unknown) => {
      jobs.push(data);
    },
  } as unknown as Queue;
  const service = new InterviewService(db, books, {} as Queue, queue, supabase);
  const topicKey = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!.key;
  const answer = await service.saveText(OWNER_ID, bookId, { topicKey, text: 'Vi boede i Ribe.' });
  jobs.length = 0;

  await service.updateAnswer(OWNER_ID, bookId, answer.id, { text: 'Vi boede uden for Ribe.' });
  await service.updateAnswer(OWNER_ID, bookId, answer.id, { text: '' });

  expect(jobs).toEqual([
    { bookId, topicKey },
    { bookId, topicKey },
  ]);
});

it('et opfølgende spørgsmål fra et andet emne afvises', async () => {
  const service = new InterviewService(
    db,
    new BooksService(db, {} as Queue, new AnalyticsService(db, null)),
    {} as Queue,
    followUpQueue,
    supabase,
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

// "Passer ikke?" (M9): et meldt spørgsmål vises ikke igen, meldingen gemmes
// én gang, og er der ikke flere åbne spørgsmål til emnet, bedes der om nye.
it('et meldt opfølgende spørgsmål forsvinder, og der bedes om nye, når emnet ikke har flere', async () => {
  const add = vi.fn(async () => ({}));
  const service = new InterviewService(
    db,
    new BooksService(db, {} as Queue, new AnalyticsService(db, null)),
    {} as Queue,
    { add } as unknown as Queue,
    supabase,
  );
  const topicKey = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!.key;
  const [first, second] = await db
    .insert(topicFollowUps)
    .values([
      { bookId, topicKey, kind: 'deeper', text: 'Hvem skød du med pilene mod?' },
      { bookId, topicKey, kind: 'new_angle', text: 'Hvor legede du helst?' },
    ])
    .returning({ id: topicFollowUps.id });
  const open = async () =>
    (await db.select().from(topicFollowUps).where(eq(topicFollowUps.status, 'open'))).map((q) => q.id);

  await service.reportFollowUp(OWNER_ID, bookId, first!.id, { reason: 'not_true' });
  await service.reportFollowUp(OWNER_ID, bookId, first!.id, { reason: 'not_true' });
  expect(await open()).toEqual([second!.id]);
  expect(await db.select().from(followUpReports)).toHaveLength(1);
  expect(add).not.toHaveBeenCalled();

  await service.reportFollowUp(OWNER_ID, bookId, second!.id, { reason: 'other', note: 'Jeg legede alene' });
  expect(await open()).toEqual([]);
  expect(add).toHaveBeenCalledWith('write', { bookId, topicKey }, expect.anything());
});

// Admins overblik (#103): pr. promptversion tælles lavede, frasorterede (og
// på hvilket tal) og meldte spørgsmål, hvert spørgsmål én gang.
it('overblikket tæller hvert spørgsmål én gang pr. promptversion', async () => {
  const topicKey = 'childhood';
  const rows = await db
    .insert(topicFollowUps)
    .values([
      { bookId, topicKey, kind: 'deeper', text: 'A', promptVersion: 'v@3', told: 0.1, assumes: 0.2, hard: 0.1 },
      { bookId, topicKey, kind: 'deeper', text: 'B', promptVersion: 'v@3', status: 'filtered', told: 0.9, assumes: 0.9, hard: 0.1 },
      { bookId, topicKey, kind: 'new_angle', text: 'C', promptVersion: 'v@3', status: 'filtered', told: 0.1, assumes: 0.2, hard: 0.8 },
      { bookId, topicKey, kind: 'deeper', text: 'D', promptVersion: 'v@2' },
    ])
    .returning({ id: topicFollowUps.id });
  await db.insert(followUpReports).values({ followUpId: rows[0]!.id, bookId, userId: OWNER_ID, reason: 'not_true' });

  const { versions } = await new AdminFollowUpsService(db).stats();

  expect(versions).toEqual([
    { promptVersion: 'v@3', generated: 3, filtered: 2, filteredBy: { told: 1, assumes: 1, hard: 1 }, reported: 1 },
    { promptVersion: 'v@2', generated: 1, filtered: 0, filteredBy: { told: 0, assumes: 0, hard: 0 }, reported: 0 },
  ]);
});

// En melding viser de svar, spørgsmålet blev lavet ud fra: dem fra før det.
// Tomme svar og svar, der kom bagefter, er ikke med.
it('en melding viser kun svarene fra før spørgsmålet blev stillet', async () => {
  const topicKey = 'childhood';
  const at = (minutes: number) => new Date(Date.UTC(2026, 10, 20, 12, minutes));
  await db.insert(interviewMessages).values([
    { sessionId, topicKey, content: 'Jeg legede i skoven.', createdAt: at(0) },
    { sessionId, topicKey, content: '  ', createdAt: at(1) },
    { sessionId, topicKey, content: 'Senere svar.', createdAt: at(10) },
  ]);
  const [question] = await db
    .insert(topicFollowUps)
    .values({ bookId, topicKey, kind: 'deeper', text: 'Hvem skød du mod?', createdAt: at(5) })
    .returning({ id: topicFollowUps.id });
  const [report] = await db
    .insert(followUpReports)
    .values({ followUpId: question!.id, bookId, userId: OWNER_ID, reason: 'not_true' })
    .returning({ id: followUpReports.id });

  expect(await new AdminFollowUpsService(db).answers(report!.id)).toEqual({ answers: ['Jeg legede i skoven.'] });
});

// Guardrails (#104): uden ændringer gælder kodens grænser, og de senest
// gemte gælder ellers. Hver ændring står i loggen, nyeste først.
it('de senest gemte grænser gælder, og hver ændring står i loggen', async () => {
  const admin = new AdminFollowUpsService(db);
  expect((await admin.guardrails()).thresholds).toEqual({ told: 0.6, assumes: 0.8, hard: 0.7 });

  await db.insert(followUpThresholds).values({
    told: 0.5, assumes: 0.8, hard: 0.7, changedBy: OWNER_ID, createdAt: new Date(Date.UTC(2026, 10, 20)),
  });
  await admin.setThresholds(OWNER_ID, { told: 0.6, assumes: 0.75, hard: 0.7 });

  const guardrails = await admin.guardrails();
  expect(guardrails.thresholds).toEqual({ told: 0.6, assumes: 0.75, hard: 0.7 });
  expect(guardrails.history.map((row) => row.assumes)).toEqual([0.75, 0.8]);
  expect(guardrails.defaults).toEqual({ told: 0.6, assumes: 0.8, hard: 0.7 });
});

// Før nye grænser gemmes, vises hvad de ville sortere fra, og hvor mange
// meldinger vurderet som rimelige de ville fange.
it('forhåndsvisningen tæller, hvad nye grænser sorterer fra og fanger', async () => {
  const topicKey = 'childhood';
  const rows = await db
    .insert(topicFollowUps)
    .values([
      { bookId, topicKey, kind: 'deeper', text: 'Fint', told: 0.1, assumes: 0.3, hard: 0.2 },
      { bookId, topicKey, kind: 'deeper', text: 'Dut-pil', told: 0.1, assumes: 0.76, hard: 0.2 },
      { bookId, topicKey, kind: 'deeper', text: 'Fortalt', status: 'filtered', told: 0.9, assumes: 0.2, hard: 0.2 },
      { bookId, topicKey, kind: 'deeper', text: 'Gammelt' },
    ])
    .returning({ id: topicFollowUps.id });
  await db.insert(followUpReports).values({
    followUpId: rows[1]!.id, bookId, userId: OWNER_ID, reason: 'not_true', verdict: 'reasonable',
  });

  const preview = await new AdminFollowUpsService(db).preview({ told: 0.6, assumes: 0.7, hard: 0.7 });

  expect(preview).toEqual({
    scored: 3,
    filteredNow: 1,
    filteredWith: 2,
    reasonable: 1,
    reasonableCaughtNow: 0,
    reasonableCaughtWith: 1,
  });
});
