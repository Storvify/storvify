import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import {
  adminActions,
  aiUsage,
  bookChapters,
  books,
  chapterAudio,
  chapterRequests,
  type Db,
} from '@storvify/db';
import type { Job, Queue } from 'bullmq';
import { asc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendBookMail } from '../mail/book-mail';
import { sendMail } from '../mail/mail';
import { BookVoicing } from './book-voicing';
import { speak, TextRejectedError } from './elevenlabs';

// Oplæsningen mod en rigtig Postgres i processen, som api'ens book-audio.test.ts.
// ElevenLabs, ffmpeg, Storage og mails er attrapper.
vi.mock('varlock/env', () => ({ ENV: {} }));
vi.mock('../supabase/supabase', () => ({
  supabase: { storage: { from: () => ({ upload: async () => ({ error: null }) }) } },
}));
vi.mock('../mail/mail', () => ({ sendMail: vi.fn(), SUPPORT_EMAIL: 'support@example.com' }));
vi.mock('../mail/book-mail', () => ({ sendBookMail: vi.fn() }));
vi.mock('./mp3', () => ({
  durationMs: async () => 1000,
  concatMp3: async (_: unknown, output: string) => (await import('node:fs/promises')).writeFile(output, 'lyd'),
}));
vi.mock('./elevenlabs', async (original) => ({
  ...(await original<typeof import('./elevenlabs')>()),
  speak: vi.fn(),
}));

const OWNER_ID = '00000000-0000-4000-8000-000000000001';
const REJECTED = 'AFVIST: noget, der ikke kan læses op.';

let db: Db;
let voicing: BookVoicing;
let requestJobs: unknown[];
let bookId: string;
let job: Job;

const spoken = (text: string) => ({
  audio: Buffer.from('lyd'),
  alignment: {
    characters: [...text],
    character_start_times_seconds: [...text].map((_, i) => i / 100),
    character_end_times_seconds: [...text].map((_, i) => (i + 1) / 100),
  },
});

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

  const [book] = await db
    .insert(books)
    .values({ creatorId: OWNER_ID, title: 'Mit liv', template: 'life-story', language: 'da', status: 'generating_audio' })
    .returning({ id: books.id });
  bookId = book!.id;
  const chapters = await db
    .insert(bookChapters)
    .values(
      [1, 2, 3, 4, 5, 6].map((n) => ({
        bookId,
        index: n - 1,
        title: `Kapitel ${n}`,
        content: [
          { id: 'p1', text: `Vi flyttede til Vejle, da jeg var lille, og det var sted ${n}.`, factIds: [] },
          { id: 'p2', text: n === 3 ? REJECTED : 'Bageriet lå på hjørnet.', factIds: [] },
        ],
        wordCount: 16,
        promptVersion: 'test',
        lockedAt: new Date(),
      })),
    )
    .returning({ id: bookChapters.id });
  await db
    .insert(chapterAudio)
    .values(chapters.map((chapter) => ({ chapterId: chapter.id, bookId, voice: 'ida' as const })));

  vi.mocked(speak).mockImplementation(async (_voice, text) => {
    if (text.includes('AFVIST')) throw new TextRejectedError('content_against_policy');
    return spoken(text);
  });
  requestJobs = [];
  voicing = new BookVoicing(db, { add: async (_: string, data: unknown) => requestJobs.push(data) } as unknown as Queue);
  job = { data: { bookId }, attemptsMade: 0, opts: { attempts: 5 } } as unknown as Job;
});

const audioRows = async () =>
  (
    await db
      .select({ audio: chapterAudio })
      .from(chapterAudio)
      .innerJoin(bookChapters, eq(bookChapters.id, chapterAudio.chapterId))
      .orderBy(asc(bookChapters.index))
  ).map((row) => row.audio);
const bookStatus = async () => (await db.select().from(books))[0]!.status;

async function setParagraphs(index: number, texts: string[]) {
  await db
    .update(bookChapters)
    .set({ content: texts.map((text, i) => ({ id: `p${i + 1}`, text, factIds: [] })) })
    .where(eq(bookChapters.index, index));
}

describe('oplæsning af hele bogen', () => {
  it('et afvist afsnit stopper ikke resten af bogen og giver ét forslag', async () => {
    await voicing.run(job);

    const rows = await audioRows();
    expect(rows.map((row) => row.status)).toEqual(['ready', 'ready', 'failed', 'ready', 'ready', 'ready']);
    expect(rows[2]).toMatchObject({ blockedParagraphIds: ['p2'], blockCount: 1 });
    expect(rows[2]!.storagePath).not.toBeNull();
    // Lyden, der ligger klar, er kapitlet uden det afviste afsnit.
    expect(new Set(rows[2]!.words.map((word) => word.paragraphId))).toEqual(new Set(['title', 'p1']));
    const requests = await db.select().from(chapterRequests);
    expect(requests).toMatchObject([{ audioBlocked: true, status: 'pending' }]);
    expect(requestJobs).toEqual([{ requestId: requests[0]!.id }]);
    expect(await bookStatus()).toBe('generating_audio');
    expect(sendBookMail).not.toHaveBeenCalled();
  });

  it('en midlertidig fejl i ét kapitel stopper ikke de næste, og et nyt forsøg laver kun det', async () => {
    await setParagraphs(2, ['Alt er godt her.']);
    let failed = false;
    vi.mocked(speak).mockImplementation(async (_voice, text) => {
      if (text === 'Kapitel 2' && !failed) {
        failed = true;
        throw new Error('Text to speech failed with 500');
      }
      return spoken(text);
    });
    await expect(voicing.run(job)).rejects.toThrow('500');
    expect((await audioRows()).filter((row) => row.status === 'ready')).toHaveLength(5);

    vi.mocked(speak).mockClear();
    await voicing.run(job);
    expect(speak).toHaveBeenCalledTimes(3);
    expect(await bookStatus()).toBe('ready');
    expect(sendBookMail).toHaveBeenCalledTimes(1);
  });

  it('afvises den nye tekst også, får support besked i stedet for et nyt forslag', async () => {
    const third = (await audioRows())[2]!;
    await db.update(chapterAudio).set({ blockCount: 1 }).where(eq(chapterAudio.id, third.id));
    await voicing.run(job);
    expect((await audioRows())[2]).toMatchObject({ blockCount: 2, blockedParagraphIds: ['p2'] });
    expect(await db.select().from(chapterRequests)).toEqual([]);
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it('læser afsnittet op uden naboerne, når det er en af dem, der bliver afvist', async () => {
    vi.mocked(speak).mockImplementation(async (_voice, text, context) => {
      if ([text, context?.previousText, context?.nextText].some((t) => t?.includes('AFVIST'))) {
        throw new TextRejectedError('content_against_policy');
      }
      return spoken(text);
    });
    await voicing.run(job);
    expect((await audioRows())[2]).toMatchObject({ blockedParagraphIds: ['p2'] });
  });

  it('beder ikke brugeren rette noget, når hele kapitlet bliver afvist', async () => {
    await setParagraphs(2, [REJECTED, REJECTED]);
    await expect(voicing.run(job)).rejects.toThrow('Every paragraph');
    expect((await audioRows())[2]).toMatchObject({ blockedParagraphIds: [], status: 'queued' });
    expect(await db.select().from(chapterRequests)).toEqual([]);
  });

  it('en afvist titel holder ikke kapitlet tilbage, og support får besked', async () => {
    await setParagraphs(2, ['Alt er godt her.']);
    await db.update(bookChapters).set({ title: 'AFVIST' }).where(eq(bookChapters.index, 2));
    await voicing.run(job);
    expect(await bookStatus()).toBe('ready');
    expect(sendMail).toHaveBeenCalledTimes(1);
  });
  it('er loftet brugt, giver "Prøv oplæsningen igen" i admin plads til at læse bogen færdig', async () => {
    await setParagraphs(2, ['Alt er godt her.']);
    // Fejlede forsøg har brugt lidt mere end loftet på $0,17.
    await db.insert(aiUsage).values({
      bookId, step: 'book_audio', model: 'test', inputTokens: 0, outputTokens: 0, cost: '0.18',
    });
    await expect(voicing.run(job)).rejects.toThrow('Audio budget reached');

    await db.insert(adminActions).values({
      customerId: OWNER_ID, action: 'audio_retried', targetType: 'book', targetId: bookId,
    });
    await voicing.run(job);
    expect(await bookStatus()).toBe('ready');
  });
  it('holder pause efter titlen og mellem afsnit, og ordenes tider følger med', async () => {
    await voicing.run(job);
    const [first] = await audioRows();
    // Hver bid varer 1 sekund i attrappen.
    const start = (id: string) => first!.words.find((word) => word.paragraphId === id)!.start;
    expect(start('p1')).toBeCloseTo(1.9);
    expect(start('p2')).toBeCloseTo(3.3);
    expect(first!.durationMs).toBe(4300);
  });
});
