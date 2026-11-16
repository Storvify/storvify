import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { bookChapters, books, chapterAudio, type Db } from '@storvify/db';
import {
  BOOK_AUDIO_BUCKET,
  BOOK_AUDIO_JOB,
  bookAudioJobId,
  QUEUES,
  type BookAudio,
  type BookAudioJob,
  type ChapterTrack,
  type SampleVoice,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Queue } from 'bullmq';
import { and, asc, eq } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { BooksService } from '../books/books.service';
import { DB } from '../db/db.module';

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
  ) {}

  // Den hemmelige nøgle, fordi bucket'en er privat og uden policies. Oprettes først ved brug.
  private get audio() {
    return createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).storage.from(BOOK_AUDIO_BUCKET);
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
    if (!started) return;
    await this.queue.add('book', { bookId }, { ...BOOK_AUDIO_JOB, jobId: bookAudioJobId(bookId) });
  }

  // Til ventesiden. Kun en betalt bog med oplæsning har rækker.
  async get(userId: string, bookId: string): Promise<BookAudio> {
    await this.books.get(userId, bookId);
    const rows = await this.db
      .select({
        chapterId: chapterAudio.chapterId,
        voice: chapterAudio.voice,
        status: chapterAudio.status,
        index: bookChapters.index,
        title: bookChapters.title,
      })
      .from(chapterAudio)
      .innerJoin(bookChapters, eq(bookChapters.id, chapterAudio.chapterId))
      .where(eq(chapterAudio.bookId, bookId))
      .orderBy(asc(bookChapters.index));
    if (rows.length === 0) throw new NotFoundException('The book has no audio');
    return {
      voice: rows[0]!.voice,
      chapters: rows.map(({ chapterId, index, title, status }) => ({ chapterId, index, title, status })),
    };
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
