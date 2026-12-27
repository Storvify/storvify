import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import {
  bookAccess,
  bookChapters,
  bookOutlines,
  bookSetupSteps,
  books,
  bookWritings,
  chapterReports,
  chapterRequests,
  storyBibles,
  type Db,
} from '@storvify/db';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BookAudioService } from '../book-audio/book-audio.service';
import { BooksService } from '../books/books.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { ChaptersService } from './chapters.service';

// Ønsker om ændringer i gennemlæsningen (#17) mod en rigtig Postgres i
// processen, som books.test.ts. Køen er en attrap: AI-delen kører i workeren.

const OWNER_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_ID = '00000000-0000-4000-8000-000000000002';

let db: Db;
let service: ChaptersService;
let bookId: string;
let chapterId: string;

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

  const books = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
  service = new ChaptersService(
    db,
    books,
    { add: vi.fn() } as unknown as Queue,
    { start: vi.fn() } as unknown as BookAudioService,
    {} as never,
  );
  bookId = (await books.create(OWNER_ID, { templateId: 'life-story' })).id;
  await db.insert(bookWritings).values({ bookId, status: 'written' });
  const [chapter] = await db
    .insert(bookChapters)
    .values({
      bookId,
      index: 0,
      title: 'Bageriet',
      content: [
        { id: 'p1', text: 'Vi flyttede til Vejle i 1964.', factIds: [] },
        { id: 'p2', text: 'Bageriet lå på hjørnet, og der duftede altid af brød.', factIds: [] },
      ],
      wordCount: 15,
      promptVersion: 'test',
    })
    .returning({ id: bookChapters.id });
  chapterId = chapter!.id;
});

// Som workeren efterlader et ønske, når Opus har et forslag til p2.
async function propose(requestId: string) {
  await db
    .update(chapterRequests)
    .set({
      status: 'proposed',
      action: 'shorten',
      paragraphs: [{ id: 'p2', text: 'Bageriet lå på hjørnet.', factIds: [] }],
    })
    .where(eq(chapterRequests.id, requestId));
}

const chapterRow = async () =>
  (await db.select().from(bookChapters).where(eq(bookChapters.id, chapterId)))[0]!;

describe('ønsker om ændringer', () => {
  it('en bruger kan ikke bede om ændringer i en anden brugers bog', async () => {
    await expect(
      service.createRequest(OTHER_ID, bookId, 0, { wish: 'Gør det kortere' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('en modtager ser først bogen, når den er færdig, og kan kun læse den', async () => {
    await db.insert(bookAccess).values({ bookId, userId: OTHER_ID, role: 'recipient' });
    await expect(service.get(OTHER_ID, bookId)).rejects.toBeInstanceOf(NotFoundException);

    // Færdig: fakta godkendt, disposition valgt, betalt, skrevet og godkendt.
    await db
      .insert(bookSetupSteps)
      .values({ bookId, step: 'topics', answers: { mode: 'suggested', topics: ['childhood'] }, completedAt: new Date() });
    await db.insert(storyBibles).values({ bookId, status: 'approved' });
    await db.insert(bookOutlines).values({ bookId, status: 'chosen', chosen: 0 });
    await db.update(books).set({ paidAt: new Date(), readAloud: 'text' }).where(eq(books.id, bookId));
    await db.update(bookChapters).set({ lockedAt: new Date() }).where(eq(bookChapters.bookId, bookId));

    expect((await service.get(OTHER_ID, bookId)).chapters).toHaveLength(1);
    await expect(
      service.createRequest(OTHER_ID, bookId, 0, { wish: 'Gør det kortere' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.approve(OTHER_ID, bookId)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('"Det har jeg ikke sagt" er både et ønske og en melding med kun det afsnit', async () => {
    await service.createRequest(OWNER_ID, bookId, 0, {
      wish: 'Det var ikke i 1964', paragraphId: 'p1', notSaid: true,
    });
    expect(await db.select().from(chapterRequests)).toMatchObject([{ notSaid: true, paragraphId: 'p1' }]);
    expect(await db.select().from(chapterReports)).toMatchObject([
      { reason: 'not_said', text: 'Vi flyttede til Vejle i 1964.', note: null },
    ]);
  });

  it('oplæsningens forslag til et afvist afsnit står ikke som et ønske i gennemlæsningen', async () => {
    await db.insert(chapterRequests).values({ chapterId, input: 'text', wish: '', audioBlocked: true, baseVersion: 1 });
    expect((await service.get(OWNER_ID, bookId)).chapters[0]!.request).toBeNull();
  });

  it('et afsnit kan anmeldes i en låst bog, men ikke af en, der ikke kan læse den', async () => {
    await db.update(bookChapters).set({ lockedAt: new Date() });
    const input = { paragraphId: 'p2', reason: 'offensive' } as const;
    await expect(service.report(OTHER_ID, bookId, 0, input)).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.report(OWNER_ID, bookId, 0, { ...input, paragraphId: 'p9' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await service.report(OWNER_ID, bookId, 0, input);
    expect(await db.select().from(chapterReports)).toMatchObject([
      { userId: OWNER_ID, reason: 'offensive', text: 'Bageriet lå på hjørnet, og der duftede altid af brød.' },
    ]);
  });

  it('et kapitel har højst ét åbent ønske ad gangen', async () => {
    await service.createRequest(OWNER_ID, bookId, 0, { wish: 'Gør det kortere' });
    await expect(
      service.createRequest(OWNER_ID, bookId, 0, { wish: 'Og mere om bageren' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('et ønske kan kun markere et afsnit, der står i kapitlet', async () => {
    await expect(
      service.createRequest(OWNER_ID, bookId, 0, { wish: 'Gør det kortere', paragraphId: 'p9' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    const request = await service.createRequest(OWNER_ID, bookId, 0, {
      wish: 'Gør det kortere',
      paragraphId: 'p2',
    });
    expect(request.paragraphId).toBe('p2');
  });

  it('et låst kapitel kan ikke ændres', async () => {
    await db.update(bookChapters).set({ lockedAt: new Date() }).where(eq(bookChapters.id, chapterId));
    await expect(
      service.createRequest(OWNER_ID, bookId, 0, { wish: 'Gør det kortere' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('et forslag kan ikke beholdes, når kapitlet er ændret siden', async () => {
    const request = await service.createRequest(OWNER_ID, bookId, 0, { wish: 'Gør det kortere' });
    await propose(request.id);
    await db.update(bookChapters).set({ version: 2 }).where(eq(bookChapters.id, chapterId));

    await expect(service.keep(OWNER_ID, bookId, request.id)).rejects.toBeInstanceOf(
      ConflictException,
    );
    const chapter = await chapterRow();
    expect(chapter.content[1]!.text).toBe('Bageriet lå på hjørnet, og der duftede altid af brød.');
    const text = await service.get(OWNER_ID, bookId);
    expect(text.chapters[0]!.request?.status).toBe('discarded');
  });

  it('Behold skriver forslaget ind og lader de andre afsnit være', async () => {
    const request = await service.createRequest(OWNER_ID, bookId, 0, { wish: 'Gør det kortere' });
    await propose(request.id);

    const text = await service.keep(OWNER_ID, bookId, request.id);

    expect(text.chapters[0]!.paragraphs).toEqual([
      { id: 'p1', text: 'Vi flyttede til Vejle i 1964.' },
      { id: 'p2', text: 'Bageriet lå på hjørnet.' },
    ]);
    expect(text.chapters[0]!.request?.status).toBe('kept');
    expect((await chapterRow()).version).toBe(2);
  });

  it('bogen kan ikke godkendes, mens et ønske er åbent', async () => {
    await service.createRequest(OWNER_ID, bookId, 0, { wish: 'Gør det kortere' });
    await expect(service.approve(OWNER_ID, bookId)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('betalingsmuren', () => {
  it('før købet er kun kapitel 1 med, og der kan ikke bedes om ændringer', async () => {
    // Fakta er godkendt og dispositionen valgt, men bogen er ikke betalt.
    await db
      .insert(bookSetupSteps)
      .values({ bookId, step: 'topics', answers: { mode: 'suggested', topics: ['childhood'] }, completedAt: new Date() });
    await db.insert(storyBibles).values({ bookId, status: 'approved' });
    await db.insert(bookOutlines).values({ bookId, status: 'chosen', chosen: 0 });
    await db.insert(bookChapters).values({
      bookId,
      index: 1,
      title: 'Skolen',
      content: [{ id: 'p3', text: 'Skolen lå ved åen.', factIds: [] }],
      wordCount: 4,
      promptVersion: 'test',
    });

    const text = await service.get(OWNER_ID, bookId);
    expect(text.chapters.map((c) => c.index)).toEqual([0]);
    await expect(
      service.createRequest(OWNER_ID, bookId, 0, { wish: 'Gør det kortere' }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(service.approve(OWNER_ID, bookId)).rejects.toBeInstanceOf(ConflictException);
  });
});
