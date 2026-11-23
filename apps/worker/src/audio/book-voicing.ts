import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { aiUsage, bookChapters, books, chapterAudio, type Db } from '@storvify/db';
import {
  AUDIO_PRICE_PER_1000_CHARS,
  audioBudget,
  audioSegments,
  BOOK_AUDIO_BUCKET,
  BookAudioJobSchema,
  joinTimings,
  type Paragraph,
  type SampleVoice,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import { UnrecoverableError, type Job } from 'bullmq';
import { and, asc, eq, ne, sum } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { isFinalFailure } from '../ai/budget';
import { DB } from '../db/db.module';
import { sendBookMail } from '../mail/book-mail';
import { sendMail, SUPPORT_EMAIL } from '../mail/mail';
import { MODEL, speak, STOCK_VOICE_IDS, toWords, withOwnClone } from './elevenlabs';
import { concatMp3, durationMs } from './mp3';

interface PendingChapter {
  rowId: string;
  chapterId: string;
  title: string;
  content: Paragraph[];
}

/**
 * Hele bogen læst op (docs/BOOK_PIPELINE.md, "Oplæsning"): én klon for hele
 * bogen, ét kapitel ad gangen, afsnit for afsnit, samlet til én mp3 pr.
 * kapitel. Kapitler med lyd springes over, så et nyt forsøg fortsætter. Lyden
 * har sit eget loft (audioBudget); loftet på $15 gælder teksten.
 */
@Injectable()
export class BookVoicing {
  private readonly logger = new Logger(BookVoicing.name);
  private readonly storage = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage;

  constructor(@Inject(DB) private readonly db: Db) {}

  async run(job: Job): Promise<void> {
    const { bookId } = BookAudioJobSchema.parse(job.data);
    const rows = await this.db
      .select({
        rowId: chapterAudio.id,
        chapterId: chapterAudio.chapterId,
        voice: chapterAudio.voice,
        status: chapterAudio.status,
        title: bookChapters.title,
        content: bookChapters.content,
      })
      .from(chapterAudio)
      .innerJoin(bookChapters, eq(bookChapters.id, chapterAudio.chapterId))
      .where(eq(chapterAudio.bookId, bookId))
      .orderBy(asc(bookChapters.index));
    if (rows.length === 0) return;
    const pending = rows.filter((row) => row.status !== 'ready');
    const voice: SampleVoice = rows[0]!.voice;
    const chars = rows
      .flatMap((row) => audioSegments(row))
      .reduce((total, segment) => total + segment.text.length, 0);
    const budget = audioBudget(chars);

    const read = async (voiceId: string) => {
      for (const chapter of pending) await this.voiceChapter(bookId, chapter, voiceId, budget);
    };
    try {
      if (pending.length > 0) {
        if (voice === 'own') await withOwnClone(this.db, this.storage, bookId, read);
        else await read(STOCK_VOICE_IDS[voice]);
      }
    } catch (err) {
      if (isFinalFailure(job, err)) await this.fail(bookId, err);
      throw err;
    }
    await this.db.update(books).set({ status: 'ready' }).where(eq(books.id, bookId));
    this.logger.log(`Voiced book ${bookId}: ${rows.length} chapters`);
    // Kun den kørsel, der læste noget op, sender, så et job, der kører igen
    // på en færdig bog, ikke giver to mails.
    if (pending.length > 0) await sendBookMail(this.db, bookId, 'ready');
  }

  private async voiceChapter(bookId: string, chapter: PendingChapter, voiceId: string, budget: number) {
    const segments = audioSegments(chapter);
    const dir = await mkdtemp(join(tmpdir(), 'book-audio-'));
    try {
      const files: string[] = [];
      const parts = [];
      for (const [i, segment] of segments.entries()) {
        await this.checkBudget(bookId, budget);
        const { audio, alignment } = await speak(voiceId, segment.text, {
          previousText: segments[i - 1]?.text,
          nextText: segments[i + 1]?.text,
        });
        const file = join(dir, `${i}.mp3`);
        await writeFile(file, audio);
        files.push(file);
        parts.push({
          paragraphId: segment.paragraphId,
          offset: segment.offset,
          words: toWords(segment.text, alignment),
          durationMs: await durationMs(file),
        });
        await this.db.insert(aiUsage).values({
          bookId,
          step: 'book_audio',
          model: MODEL,
          inputTokens: 0,
          outputTokens: 0,
          cost: ((segment.text.length / 1000) * AUDIO_PRICE_PER_1000_CHARS).toFixed(6),
        });
      }
      const output = join(dir, `${randomUUID()}.mp3`);
      await concatMp3(files, output);
      const path = `${bookId}/chapters/${chapter.chapterId}.mp3`;
      const { error } = await this.storage
        .from(BOOK_AUDIO_BUCKET)
        .upload(path, await readFile(output), { contentType: 'audio/mpeg', upsert: true });
      if (error) throw error;
      await this.db
        .update(chapterAudio)
        .set({
          status: 'ready',
          storagePath: path,
          durationMs: parts.reduce((total, part) => total + part.durationMs, 0),
          words: joinTimings(parts),
          error: null,
        })
        .where(eq(chapterAudio.id, chapter.rowId));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  // Lydens eget loft: stopper et job, der gentager sig, uden nye forsøg.
  private async checkBudget(bookId: string, budget: number) {
    const [row] = await this.db
      .select({ spent: sum(aiUsage.cost) })
      .from(aiUsage)
      .where(and(eq(aiUsage.bookId, bookId), eq(aiUsage.step, 'book_audio')));
    const spent = Number(row?.spent ?? 0);
    if (spent >= budget) {
      throw new UnrecoverableError(`Audio budget reached ($${spent.toFixed(2)} of $${budget.toFixed(2)})`);
    }
  }

  // Sidste forsøg: kapitlerne uden lyd bliver failed, og support får besked.
  private async fail(bookId: string, err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    await this.db
      .update(chapterAudio)
      .set({ status: 'failed', error: message })
      .where(and(eq(chapterAudio.bookId, bookId), ne(chapterAudio.status, 'ready')));
    await sendMail({
      to: SUPPORT_EMAIL,
      subject: `Oplæsningen fejlede: ${bookId}`,
      text: `Oplæsningen af bogen ${bookId} fejlede efter sidste forsøg. Fejlen står i chapter_audio.error.`,
    });
  }
}
