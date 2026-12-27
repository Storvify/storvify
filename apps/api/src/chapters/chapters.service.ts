import { randomUUID } from 'node:crypto';
import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { bookChapters, bookWritings, chapterReports, chapterRequests, isUniqueViolation, type Db } from '@storvify/db';
import {
  AUDIO_BUCKET,
  chapterRequestJob,
  countWords,
  OPEN_REQUEST_STATUSES,
  QUEUES,
  type AudioMimeType,
  type BookChapters,
  type ChapterRequest,
  type ChapterRequestJob,
  type CreateChapterReport,
  type CreateChapterRequest,
  type SaveAudioRequest,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { BookAudioService } from '../book-audio/book-audio.service';
import { BooksService } from '../books/books.service';
import { DB, SUPABASE, type Supabase } from '../db/db.module';

const EXTENSIONS: Record<AudioMimeType, string> = {
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/ogg': 'ogg',
};

type RequestRow = typeof chapterRequests.$inferSelect;

const toRequest = (row: RequestRow): ChapterRequest => ({
  id: row.id,
  status: row.status,
  action: row.action,
  wish: row.wish,
  paragraphId: row.paragraphId,
  paragraphs: (row.paragraphs ?? []).map(({ id, text }) => ({ id, text })),
});

/**
 * Bogens tekst til gennemlæsningen (docs/BOOK_PIPELINE.md, "Gennemlæsning og
 * lås"). Kapitlerne skrives i workeren; her læser brugeren dem, beder om
 * ændringer og godkender, og godkendelsen låser teksten, før der laves lyd.
 */
@Injectable()
export class ChaptersService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    @InjectQueue(QUEUES.chapterRequests) private readonly queue: Queue<ChapterRequestJob>,
    private readonly bookAudio: BookAudioService,
    @Inject(SUPABASE) private readonly supabase: Supabase,
  ) {}

  // Den hemmelige nøgle, fordi bucket'en er privat.
  private get audio() {
    return this.supabase.storage.from(AUDIO_BUCKET);
  }

  // Før købet er kun kapitel 1 med (betalingsmuren, docs/DOMAIN.md). Det
  // gælder også en bog, der blev skrevet færdig, før muren kom.
  async get(userId: string, bookId: string): Promise<BookChapters> {
    const sample = (await this.books.get(userId, bookId)).progress.stage === 'sample';
    const [writing] = await this.db
      .select({ status: bookWritings.status })
      .from(bookWritings)
      .where(eq(bookWritings.bookId, bookId));
    const rows = await this.db
      .select({
        id: bookChapters.id,
        index: bookChapters.index,
        title: bookChapters.title,
        wordCount: bookChapters.wordCount,
        content: bookChapters.content,
        lockedAt: bookChapters.lockedAt,
      })
      .from(bookChapters)
      .where(and(eq(bookChapters.bookId, bookId), sample ? eq(bookChapters.index, 0) : undefined))
      .orderBy(asc(bookChapters.index));
    // Det seneste ønske pr. kapitel.
    const requests =
      rows.length === 0
        ? []
        : await this.db
            .select()
            .from(chapterRequests)
            .where(
              and(
                inArray(
                  chapterRequests.chapterId,
                  rows.map((row) => row.id),
                ),
                // Oplæsningens egne forslag vises ved lyden (BookAudioService).
                eq(chapterRequests.audioBlocked, false),
              ),
            )
            .orderBy(desc(chapterRequests.createdAt));
    const latest = new Map<string, RequestRow>();
    for (const request of requests) {
      if (!latest.has(request.chapterId)) latest.set(request.chapterId, request);
    }
    return {
      status: writing?.status ?? null,
      locked: rows.length > 0 && rows.every((row) => row.lockedAt !== null),
      chapters: rows.map((row) => {
        const request = latest.get(row.id);
        return {
          index: row.index,
          title: row.title,
          wordCount: row.wordCount,
          paragraphs: row.content.map(({ id, text }) => ({ id, text })),
          request: request ? toRequest(request) : null,
        };
      }),
    };
  }

  // Godkendelsen låser alle kapitler på én gang. Kun når bogen er færdigskrevet,
  // uden åbne ønsker, og kun én gang. Så læses hele bogen op (BookAudioService).
  async approve(userId: string, bookId: string): Promise<BookChapters> {
    await this.bought(userId, bookId);
    const text = await this.get(userId, bookId);
    if (text.status !== 'written') throw new ConflictException('The book is not written yet');
    if (text.locked) throw new ConflictException('The text is already locked');
    if (text.chapters.some((c) => c.request && isOpen(c.request.status))) {
      throw new ConflictException('A change request is still open');
    }
    await this.db
      .update(bookChapters)
      .set({ lockedAt: new Date() })
      .where(and(eq(bookChapters.bookId, bookId), isNull(bookChapters.lockedAt)));
    await this.bookAudio.start(bookId);
    return this.get(userId, bookId);
  }

  async createRequest(
    userId: string,
    bookId: string,
    index: number,
    input: CreateChapterRequest,
  ): Promise<ChapterRequest> {
    const chapter = await this.openChapter(userId, bookId, index, input.paragraphId);
    return this.insertRequest({
      id: randomUUID(),
      chapterId: chapter.id,
      input: 'text',
      wish: input.wish,
      paragraphId: input.paragraphId ?? null,
      notSaid: input.notSaid ?? false,
      baseVersion: chapter.version,
    }, this.notSaidReport(userId, chapter, input));
  }

  async createAudioRequest(
    userId: string,
    bookId: string,
    index: number,
    input: SaveAudioRequest,
    mimeType: AudioMimeType,
    audio: Buffer,
  ): Promise<ChapterRequest> {
    const chapter = await this.openChapter(userId, bookId, index, input.paragraphId);
    const id = randomUUID();
    const path = `${bookId}/requests/${id}.${EXTENSIONS[mimeType]}`;
    const { error } = await this.audio.upload(path, audio, { contentType: mimeType });
    if (error) throw error;
    try {
      return await this.insertRequest({
        id,
        chapterId: chapter.id,
        input: 'audio',
        paragraphId: input.paragraphId ?? null,
        notSaid: input.notSaid ?? false,
        audioPath: path,
        audioDurationMs: input.durationMs,
        baseVersion: chapter.version,
      }, this.notSaidReport(userId, chapter, input));
    } catch (err) {
      await this.audio.remove([path]);
      throw err;
    }
  }

  /**
   * En melding om et afsnit ("Anmeld teksten"). Alle, der kan læse bogen, kan
   * melde, også i smagsprøven og en færdig bog. Teksten ændres ikke.
   */
  async report(userId: string, bookId: string, index: number, input: CreateChapterReport): Promise<void> {
    // get afgør, hvad brugeren må læse (før købet kun kapitel 1).
    const readable = (await this.get(userId, bookId)).chapters.find((c) => c.index === index);
    const paragraph = readable?.paragraphs.find((p) => p.id === input.paragraphId);
    if (!paragraph) throw new NotFoundException(`Paragraph ${input.paragraphId} is not in chapter ${index}`);
    const [chapter] = await this.db
      .select({ id: bookChapters.id })
      .from(bookChapters)
      .where(and(eq(bookChapters.bookId, bookId), eq(bookChapters.index, index)));
    await this.db.insert(chapterReports).values({
      chapterId: chapter!.id,
      userId,
      reason: input.reason,
      text: paragraph.text,
      // Kun "Noget andet" har en tekst; den gemmes ikke ved de faste grunde.
      note: input.reason === 'other' ? input.note || null : null,
    });
  }

  // "Det har jeg ikke sagt" om et afsnit er også en melding til os, så vi kan
  // se, hvor AI'en digter. Ønsket selv sendes ikke med.
  private notSaidReport(
    userId: string,
    chapter: { id: string; content: { id: string; text: string }[] },
    { notSaid, paragraphId }: { notSaid?: boolean; paragraphId?: string },
  ): typeof chapterReports.$inferInsert | null {
    const paragraph = notSaid ? chapter.content.find((p) => p.id === paragraphId) : undefined;
    return paragraph ? { chapterId: chapter.id, userId, reason: 'not_said', text: paragraph.text } : null;
  }

  /**
   * Forslaget skrives ind i kapitlet på de samme afsnits-id'er. Er kapitlet
   * ændret, siden ønsket blev sendt, er forslaget forældet og kasseres.
   */
  async keep(userId: string, bookId: string, requestId: string): Promise<BookChapters> {
    const { request, chapter } = await this.loadRequest(userId, bookId, requestId);
    if (request.status !== 'proposed') throw new ConflictException('Nothing to keep');
    if (chapter.version !== request.baseVersion) {
      await this.setStatus(requestId, 'discarded');
      throw new ConflictException('The chapter has changed since the request');
    }

    const proposed = new Map((request.paragraphs ?? []).map((p) => [p.id, p]));
    const content = chapter.content.map((p) => proposed.get(p.id) ?? p);
    // Kodetjekkets længdefund og fundene på de ændrede afsnit afløses af forslagets.
    const issues = [
      ...chapter.issues.filter(
        (issue) =>
          issue.paragraphId !== null
            ? !proposed.has(issue.paragraphId)
            : !request.issues.some((i) => i.kind === issue.kind && i.paragraphId === null),
      ),
      ...request.issues,
    ];
    await this.db.transaction(async (tx) => {
      const updated = await tx
        .update(bookChapters)
        .set({
          content,
          issues,
          wordCount: content.reduce((sum, p) => sum + countWords(p.text), 0),
          version: chapter.version + 1,
        })
        .where(and(eq(bookChapters.id, chapter.id), eq(bookChapters.version, request.baseVersion)))
        .returning({ id: bookChapters.id });
      if (updated.length === 0) throw new ConflictException('The chapter has changed');
      await tx
        .update(chapterRequests)
        .set({ status: 'kept' })
        .where(eq(chapterRequests.id, requestId));
    });
    return this.get(userId, bookId);
  }

  /** Fortryd et forslag, eller ryd et ønske, AI'en ikke kunne bruge. */
  async discard(userId: string, bookId: string, requestId: string): Promise<BookChapters> {
    const { request } = await this.loadRequest(userId, bookId, requestId);
    if (!['proposed', 'unclear', 'failed'].includes(request.status)) {
      throw new ConflictException('Nothing to discard');
    }
    await this.setStatus(requestId, 'discarded');
    return this.get(userId, bookId);
  }

  /** Kapitlet, der må få et nyt ønske: bogen er skrevet, kapitlet åbent og uden åbent ønske. */
  // Gennemlæsningen og ønskerne kommer efter købet.
  private async bought(userId: string, bookId: string): Promise<void> {
    if ((await this.books.getAsCreator(userId, bookId)).progress.stage === 'sample') {
      throw new ConflictException('The book is not bought yet');
    }
  }

  private async openChapter(
    userId: string,
    bookId: string,
    index: number,
    paragraphId?: string,
  ) {
    await this.bought(userId, bookId);
    const text = await this.get(userId, bookId);
    if (text.status !== 'written') throw new ConflictException('The book is not written yet');
    const [chapter] = await this.db
      .select({
        id: bookChapters.id,
        version: bookChapters.version,
        lockedAt: bookChapters.lockedAt,
        content: bookChapters.content,
      })
      .from(bookChapters)
      .where(and(eq(bookChapters.bookId, bookId), eq(bookChapters.index, index)));
    if (!chapter) throw new NotFoundException(`Chapter ${index} not found`);
    if (chapter.lockedAt) throw new ConflictException('The chapter is locked');
    if (paragraphId !== undefined && !chapter.content.some((p) => p.id === paragraphId)) {
      throw new BadRequestException(`Paragraph ${paragraphId} is not in chapter ${index}`);
    }
    const request = text.chapters.find((c) => c.index === index)?.request;
    if (request && isOpen(request.status)) {
      throw new ConflictException('The chapter already has an open request');
    }
    return chapter;
  }

  private async insertRequest(
    values: typeof chapterRequests.$inferInsert,
    report: typeof chapterReports.$inferInsert | null,
  ) {
    let row: RequestRow;
    try {
      row = await this.db.transaction(async (tx) => {
        const [created] = await tx.insert(chapterRequests).values(values).returning();
        if (report) await tx.insert(chapterReports).values(report);
        return created!;
      });
    } catch (err) {
      // Det unikke indeks fanger to ønsker sendt på samme tid.
      if (isUniqueViolation(err)) {
        throw new ConflictException('The chapter already has an open request');
      }
      throw err;
    }
    await this.queue.add('chapter-request', { requestId: row.id }, chapterRequestJob(row.id));
    return toRequest(row);
  }

  private async loadRequest(userId: string, bookId: string, requestId: string) {
    await this.books.getAsCreator(userId, bookId);
    const [row] = await this.db
      .select({ request: chapterRequests, chapter: bookChapters })
      .from(chapterRequests)
      .innerJoin(bookChapters, eq(bookChapters.id, chapterRequests.chapterId))
      .where(and(eq(chapterRequests.id, requestId), eq(bookChapters.bookId, bookId)));
    if (!row) throw new NotFoundException(`Request ${requestId} not found`);
    if (row.chapter.lockedAt) throw new ConflictException('The chapter is locked');
    return row;
  }

  private async setStatus(requestId: string, status: RequestRow['status']) {
    await this.db
      .update(chapterRequests)
      .set({ status })
      .where(eq(chapterRequests.id, requestId));
  }
}

const isOpen = (status: ChapterRequest['status']) =>
  (OPEN_REQUEST_STATUSES as readonly string[]).includes(status);
