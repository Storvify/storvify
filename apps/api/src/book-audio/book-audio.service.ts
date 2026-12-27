import { InjectQueue } from '@nestjs/bullmq';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { adminActions, bookChapters, books, chapterAudio, chapterRequests, type Db } from '@storvify/db';
import {
  BOOK_AUDIO_BUCKET,
  BOOK_AUDIO_JOB,
  bookAudioJobId,
  chapterRequestJob,
  countWords,
  JOB_NAMES,
  OPEN_REQUEST_STATUSES,
  QUEUES,
  type BlockedAudio,
  type BookAudio,
  type BookAudioJob,
  type ChapterRequestJob,
  type ChapterTrack,
  type ResolveBlocked,
  type SampleVoice,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { BooksService } from '../books/books.service';
import { DB, SUPABASE, type Supabase } from '../db/db.module';
import { enqueue } from '../queues/enqueue';

// Signerede lyd-URL'er holder en time; siden henter nye, når den åbnes igen.
export const SIGNED_URL_SECONDS = 60 * 60;

/**
 * Oplæsningen af hele bogen (docs/BOOK_PIPELINE.md, "Oplæsning"). Starter,
 * når bogen er betalt, har en stemme, og teksten er godkendt og låst: én
 * queued-række pr. kapitel og ét job på køen audio. Idempotent: rækker, der
 * findes, og et job i gang røres ikke.
 */
@Injectable()
export class BookAudioService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    @InjectQueue(QUEUES.audio) private readonly queue: Queue<BookAudioJob>,
    @Inject(SUPABASE) private readonly supabase: Supabase,
    @InjectQueue(QUEUES.chapterRequests) private readonly requests: Queue<ChapterRequestJob>,
  ) {}

  // Den hemmelige nøgle, fordi bucket'en er privat og uden policies.
  private get audio() {
    return this.supabase.storage.from(BOOK_AUDIO_BUCKET);
  }

  // Kaldes, når teksten godkendes, når bogen betales, og når stemmen vælges.
  // Gør intet, før alle tre er på plads.
  async start(bookId: string): Promise<void> {
    const [book] = await this.db
      .select({ paidAt: books.paidAt, readAloud: books.readAloud, stockVoice: books.stockVoice })
      .from(books)
      .where(eq(books.id, bookId));
    if (!book?.paidAt || !book.readAloud) return;
    const voice: SampleVoice = book.readAloud === 'voice' ? 'own' : (book.stockVoice ?? 'ida');
    const started = await this.db.transaction(async (tx) => {
      const chapters = await tx
        .select({ id: bookChapters.id, lockedAt: bookChapters.lockedAt })
        .from(bookChapters)
        .where(eq(bookChapters.bookId, bookId));
      // Teksten låses samlet ved godkendelsen (ChaptersService.approve).
      if (chapters.length === 0 || chapters.some((chapter) => chapter.lockedAt === null)) return false;
      await tx
        .insert(chapterAudio)
        .values(chapters.map((chapter) => ({ chapterId: chapter.id, bookId, voice })))
        .onConflictDoNothing({ target: chapterAudio.chapterId });
      await tx.update(books).set({ status: 'generating_audio' }).where(eq(books.id, bookId));
      return true;
    });
    if (started) await this.enqueueBook(bookId);
  }

  // Jobbet læser det op, der mangler, og gør bogen færdig, når intet mangler.
  private async enqueueBook(bookId: string): Promise<void> {
    await enqueue(
      this.queue.add(JOB_NAMES.bookAudio, { bookId }, { ...BOOK_AUDIO_JOB, jobId: bookAudioJobId(bookId) }),
    );
  }

  /**
   * "Prøv oplæsningen igen" i admin, når en bog hænger: de fejlede kapitler
   * læses op igen. Afviste afsnit venter stadig på brugeren, men et forslag,
   * hvis job aldrig kom i køen, bestilles igen (samme job-id, så aldrig to).
   */
  async retry(staffId: string, bookId: string): Promise<void> {
    const [book] = await this.db
      .select({ creatorId: books.creatorId, status: books.status })
      .from(books)
      .where(and(eq(books.id, bookId), isNull(books.deletedAt)));
    if (!book) throw new NotFoundException('Unknown book');
    if (book.status !== 'generating_audio') throw new ConflictException('The book is not being read aloud');
    await this.db.transaction(async (tx) => {
      await tx
        .update(chapterAudio)
        .set({ status: 'queued', error: null })
        .where(
          and(
            eq(chapterAudio.bookId, bookId),
            eq(chapterAudio.status, 'failed'),
            sql`${chapterAudio.blockedParagraphIds} = '[]'::jsonb`,
          ),
        );
      await tx.insert(adminActions).values({
        staffId,
        customerId: book.creatorId,
        action: 'audio_retried',
        targetType: 'book',
        targetId: bookId,
      });
    });
    const pending = await this.db
      .select({ id: chapterRequests.id })
      .from(chapterRequests)
      .innerJoin(bookChapters, eq(bookChapters.id, chapterRequests.chapterId))
      .where(
        and(
          eq(bookChapters.bookId, bookId),
          eq(chapterRequests.audioBlocked, true),
          eq(chapterRequests.status, 'pending'),
        ),
      );
    for (const { id } of pending) {
      await this.requests.add('chapter-request', { requestId: id }, chapterRequestJob(id));
    }
    // Et job, der venter på næste forsøg, ville ellers optage bogens job-id.
    const waiting = await this.queue.getJob(bookAudioJobId(bookId));
    if (waiting && !(await waiting.isActive())) await waiting.remove();
    await this.enqueueBook(bookId);
  }

  // Til ventesiden. Kun en betalt bog med oplæsning har rækker.
  async get(userId: string, bookId: string): Promise<BookAudio> {
    const { role } = await this.books.get(userId, bookId);
    const rows = await this.db
      .select({
        chapterId: chapterAudio.chapterId,
        voice: chapterAudio.voice,
        status: chapterAudio.status,
        index: bookChapters.index,
        title: bookChapters.title,
        content: bookChapters.content,
        blockedParagraphIds: chapterAudio.blockedParagraphIds,
        blockCount: chapterAudio.blockCount,
      })
      .from(chapterAudio)
      .innerJoin(bookChapters, eq(bookChapters.id, chapterAudio.chapterId))
      .where(eq(chapterAudio.bookId, bookId))
      .orderBy(asc(bookChapters.index));
    if (rows.length === 0) throw new NotFoundException('The book has no audio');
    const blocked = role === 'creator' ? rows.filter((row) => row.blockedParagraphIds.length > 0) : [];
    const requests =
      blocked.length === 0
        ? []
        : await this.db
            .select()
            .from(chapterRequests)
            .where(
              and(
                inArray(chapterRequests.chapterId, blocked.map((row) => row.chapterId)),
                eq(chapterRequests.audioBlocked, true),
                inArray(chapterRequests.status, [...OPEN_REQUEST_STATUSES]),
              ),
            )
            .orderBy(desc(chapterRequests.createdAt));
    const blockedAudio = (row: (typeof rows)[number]): BlockedAudio | null => {
      if (!blocked.includes(row)) return null;
      const request = requests.find((r) => r.chapterId === row.chapterId);
      return {
        state: row.blockCount > 1 ? 'support' : request?.status === 'pending' ? 'preparing' : 'ask',
        paragraphs: row.content
          .filter((p) => row.blockedParagraphIds.includes(p.id))
          .map(({ id, text }) => ({
            id,
            text,
            suggestion: request?.paragraphs?.find((p) => p.id === id)?.text ?? null,
          })),
      };
    };
    return {
      voice: rows[0]!.voice,
      chapters: rows.map((row) => ({
        chapterId: row.chapterId,
        index: row.index,
        title: row.title,
        status: row.status,
        blocked: blockedAudio(row),
      })),
    };
  }

  /**
   * Skaberens svar på et afsnit, der ikke kunne læses op. Spring over: lyden
   * uden afsnittet bliver kapitlets lyd, og teksten står uændret. Godkend: kun
   * de afviste afsnit får ny tekst (undtagelsen fra låsen i docs/DOMAIN.md), og
   * kapitlet læses op igen.
   */
  async resolveBlocked(userId: string, bookId: string, chapterId: string, input: ResolveBlocked): Promise<BookAudio> {
    await this.books.getAsCreator(userId, bookId);
    await this.db.transaction(async (tx) => {
      const [audio] = await tx
        .select({ id: chapterAudio.id, blocked: chapterAudio.blockedParagraphIds })
        .from(chapterAudio)
        .where(and(eq(chapterAudio.bookId, bookId), eq(chapterAudio.chapterId, chapterId)))
        .for('update');
      if (!audio) throw new NotFoundException('The chapter has no audio');
      if (audio.blocked.length === 0) throw new ConflictException('No paragraph is waiting');

      if (input.action === 'approve') {
        const texts = new Map(input.paragraphs.map((p) => [p.id, p.text]));
        if (texts.size !== audio.blocked.length || !audio.blocked.every((id) => texts.has(id))) {
          throw new BadRequestException('Only the paragraphs that were rejected can be changed');
        }
        const [chapter] = await tx
          .select({ content: bookChapters.content, version: bookChapters.version })
          .from(bookChapters)
          .where(eq(bookChapters.id, chapterId));
        const content = chapter!.content.map((p) => ({ ...p, text: texts.get(p.id) ?? p.text }));
        await tx
          .update(bookChapters)
          .set({
            content,
            wordCount: content.reduce((sum, p) => sum + countWords(p.text), 0),
            version: chapter!.version + 1,
          })
          .where(eq(bookChapters.id, chapterId));
      }
      await tx
        .update(chapterAudio)
        .set({ status: input.action === 'skip' ? 'ready' : 'queued', blockedParagraphIds: [], error: null })
        .where(eq(chapterAudio.id, audio.id));
      await tx
        .update(chapterRequests)
        .set({ status: input.action === 'skip' ? 'discarded' : 'kept' })
        .where(
          and(
            eq(chapterRequests.chapterId, chapterId),
            eq(chapterRequests.audioBlocked, true),
            inArray(chapterRequests.status, [...OPEN_REQUEST_STATUSES]),
          ),
        );
    });
    await this.enqueueBook(bookId);
    return this.get(userId, bookId);
  }

  // Et kapitels lyd til afspilleren: signeret url, længde og ordenes tider.
  async track(userId: string, bookId: string, chapterId: string): Promise<ChapterTrack> {
    await this.books.get(userId, bookId);
    const [row] = await this.db
      .select({
        status: chapterAudio.status,
        storagePath: chapterAudio.storagePath,
        durationMs: chapterAudio.durationMs,
        words: chapterAudio.words,
      })
      .from(chapterAudio)
      .where(and(eq(chapterAudio.bookId, bookId), eq(chapterAudio.chapterId, chapterId)));
    if (row?.status !== 'ready' || !row.storagePath) {
      throw new NotFoundException('The chapter has no audio');
    }
    const { data, error } = await this.audio.createSignedUrl(row.storagePath, SIGNED_URL_SECONDS);
    if (error || !data) throw error ?? new Error('Could not sign the audio URL');
    return { url: data.signedUrl, durationMs: row.durationMs, words: row.words };
  }
}
