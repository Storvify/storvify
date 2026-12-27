import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { adminActions, bookAccess, bookChapters, books, chapterAudio, chapterRequests, type Db } from '@storvify/db';
import type { Queue } from 'bullmq';
import { asc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it } from 'vitest';
import { BooksService } from '../books/books.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { BookAudioService } from './book-audio.service';

// Start af oplæsningen mod en rigtig Postgres i processen, som
// chapters.test.ts. Køen er en attrap, der som BullMQ kun har ét job pr. id.

const OWNER_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_ID = '00000000-0000-4000-8000-000000000002';

let db: Db;
let service: BookAudioService;
let jobs: Map<string, { name: string; data: unknown }>;
let bookId: string;

const requested: string[] = [];

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create role authenticated;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values ('${OWNER_ID}', 'ejer@example.com'), ('${OTHER_ID}', 'anden@example.com');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  await client.exec(`insert into profiles (id) values ('${OWNER_ID}'), ('${OTHER_ID}')`);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;

  jobs = new Map();
  const queue = {
    add: async (name: string, data: unknown, opts: { jobId: string }) => {
      if (!jobs.has(opts.jobId)) jobs.set(opts.jobId, { name, data });
    },
    getJob: async (id: string) =>
      jobs.has(id) ? { isActive: async () => false, remove: async () => jobs.delete(id) } : undefined,
  } as unknown as Queue;
  const bookService = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  service = new BookAudioService(db, bookService, queue, {} as never, {
    add: async (_name: string, data: { requestId: string }) => requested.push(data.requestId),
  } as never);
  requested.length = 0;
  bookId = (await bookService.create(OWNER_ID, { templateId: 'life-story' })).id;
  await db.insert(bookChapters).values(
    ['Bageriet', 'Fjorden'].map((title, index) => ({
      bookId,
      index,
      title,
      content: [
        { id: 'p1', text: 'Vi flyttede til Vejle i 1964.', factIds: [] },
        { id: 'p2', text: 'Bageriet lå på hjørnet.', factIds: [] },
      ],
      wordCount: 10,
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

const chapterRow = async () =>
  (await db.select().from(bookChapters).orderBy(asc(bookChapters.index)))[0]!;

// Som workeren efterlader kapitel 1, når ElevenLabs har afvist `ids`.
async function blockChapter(ids: string[]): Promise<string> {
  await db.update(bookChapters).set({ lockedAt: new Date() });
  await service.start(bookId);
  jobs.clear();
  const { id } = await chapterRow();
  await db
    .update(chapterAudio)
    .set({ status: 'failed', blockedParagraphIds: ids, blockCount: 1, storagePath: 'lyd.mp3' })
    .where(eq(chapterAudio.chapterId, id));
  await db.insert(chapterRequests).values({
    chapterId: id,
    input: 'text',
    wish: '',
    audioBlocked: true,
    baseVersion: 1,
    status: 'proposed',
    paragraphs: ids.map((p) => ({ id: p, text: 'Vi flyttede.', factIds: [] })),
  });
  return id;
}

const audioRow = async (chapterId: string) =>
  (await db.select().from(chapterAudio).where(eq(chapterAudio.chapterId, chapterId)))[0]!;

describe('et afsnit, der ikke kunne læses op', () => {
  it('vises for skaberen med forslaget', async () => {
    await blockChapter(['p1']);
    const [first, second] = (await service.get(OWNER_ID, bookId)).chapters;
    expect(first!.blocked).toEqual({
      state: 'ask',
      paragraphs: [{ id: 'p1', text: 'Vi flyttede til Vejle i 1964.', suggestion: 'Vi flyttede.' }],
    });
    expect(second!.blocked).toBeNull();
  });

  it('spring over gør kapitlet klart uden at ændre teksten', async () => {
    const chapterId = await blockChapter(['p1']);
    await service.resolveBlocked(OWNER_ID, bookId, chapterId, { action: 'skip' });
    expect(await audioRow(chapterId)).toMatchObject({ status: 'ready', blockedParagraphIds: [] });
    expect(await chapterRow()).toMatchObject({ version: 1, content: [{ text: 'Vi flyttede til Vejle i 1964.' }, {}] });
    expect(jobs.size).toBe(1);
  });

  it('en godkendt tekst ændrer kun det afviste afsnit og læser kapitlet op igen', async () => {
    const chapterId = await blockChapter(['p1']);
    await service.resolveBlocked(OWNER_ID, bookId, chapterId, {
      action: 'approve',
      paragraphs: [{ id: 'p1', text: 'Vi flyttede til byen.' }],
    });
    const chapter = await chapterRow();
    expect(chapter.content.map((p) => p.text)).toEqual(['Vi flyttede til byen.', 'Bageriet lå på hjørnet.']);
    expect(chapter.version).toBe(2);
    expect(await audioRow(chapterId)).toMatchObject({ status: 'queued', blockedParagraphIds: [] });
    expect(jobs.size).toBe(1);
    // Svaret gælder kun én gang.
    await expect(
      service.resolveBlocked(OWNER_ID, bookId, chapterId, { action: 'skip' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('et afsnit, der ikke er afvist, kan ikke ændres i den låste bog', async () => {
    const chapterId = await blockChapter(['p1']);
    for (const paragraphs of [
      [{ id: 'p2', text: 'Noget andet' }],
      [{ id: 'p1', text: 'Vi flyttede.' }, { id: 'p2', text: 'Noget andet' }],
    ]) {
      await expect(
        service.resolveBlocked(OWNER_ID, bookId, chapterId, { action: 'approve', paragraphs }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    expect((await chapterRow()).version).toBe(1);
  });

  it('kun skaberen kan svare', async () => {
    const chapterId = await blockChapter(['p1']);
    const skip = () => service.resolveBlocked(OTHER_ID, bookId, chapterId, { action: 'skip' });
    await expect(skip()).rejects.toBeInstanceOf(NotFoundException);
    await db.insert(bookAccess).values({ bookId, userId: OTHER_ID, role: 'recipient' });
    await expect(skip()).rejects.toSatisfy(
      (err) => err instanceof NotFoundException || err instanceof ForbiddenException,
    );
    expect((await audioRow(chapterId)).status).toBe('failed');
  });
});

describe('prøv oplæsningen igen i admin', () => {
  it('sætter kun kapitler, der fejlede uden et afvist afsnit, i kø og skriver i loggen', async () => {
    const blocked = await blockChapter(['p1']);
    const [other] = (await db.select().from(chapterAudio)).filter((row) => row.chapterId !== blocked);
    await db.update(chapterAudio).set({ status: 'failed', error: 'fejl' }).where(eq(chapterAudio.id, other!.id));

    await service.retry(OTHER_ID, bookId);

    expect(await audioRow(other!.chapterId)).toMatchObject({ status: 'queued', error: null });
    expect(await audioRow(blocked)).toMatchObject({ status: 'failed', blockedParagraphIds: ['p1'] });
    expect(jobs.size).toBe(1);
    expect(await db.select().from(adminActions)).toMatchObject([
      { action: 'audio_retried', staffId: OTHER_ID, customerId: OWNER_ID, targetId: bookId },
    ]);
  });
  it('bestiller et forslag igen, når jobbet aldrig kom i køen', async () => {
    await blockChapter(['p1']);
    await db.update(chapterRequests).set({ status: 'pending', paragraphs: null });
    const [request] = await db.select().from(chapterRequests);

    await service.retry(OTHER_ID, bookId);

    expect(requested).toEqual([request!.id]);
  });
});
