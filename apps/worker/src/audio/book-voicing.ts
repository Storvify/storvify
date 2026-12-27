import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  adminActions,
  aiUsage,
  bookChapters,
  books,
  chapterAudio,
  chapterRequests,
  type Db,
} from '@storvify/db';
import {
  AUDIO_PRICE_PER_1000_CHARS,
  audioBudget,
  audioSegments,
  BOOK_AUDIO_BUCKET,
  BookAudioJobSchema,
  chapterRequestJob,
  joinTimings,
  QUEUES,
  type ChapterRequestJob,
  type SampleVoice,
} from '@storvify/shared';
import { UnrecoverableError, type Job, type Queue } from 'bullmq';
import { and, asc, eq, ne, sql, sum } from 'drizzle-orm';
import { errorMessage, isFinalFailure } from '../ai/budget';
import { DB } from '../db/db.module';
import { supabase } from '../supabase/supabase';
import { sendBookMail } from '../mail/book-mail';
import { sendMail, SUPPORT_EMAIL } from '../mail/mail';
import {
  MODEL,
  speak,
  STOCK_VOICE_IDS,
  TextRejectedError,
  toWords,
  withOwnClone,
  type SpeakContext,
} from './elevenlabs';
import { concatMp3, durationMs } from './mp3';

type Row = Awaited<ReturnType<BookVoicing['load']>>[number];

// Et kapitel med afviste afsnit venter på brugeren, ikke på os.
const waits = (row: Row) => row.status !== 'ready' && row.blockedParagraphIds.length === 0;

// Stilheden efter titlen og mellem afsnit, oven i de ca. 0,1-0,3 sekunder, der
// allerede er i lyden. Uden den løber titlen og afsnittene sammen.
const TITLE_PAUSE_MS = 900;
const PARAGRAPH_PAUSE_MS = 400;

/** Ingen pause til sidst i kapitlet eller midt i et langt afsnit, der er delt. */
function pauseAfter(paragraphId: string, next: string | undefined): number {
  if (next === undefined || next === paragraphId) return 0;
  return paragraphId === 'title' ? TITLE_PAUSE_MS : PARAGRAPH_PAUSE_MS;
}

/**
 * Hele bogen læst op (docs/BOOK_PIPELINE.md, "Oplæsning"): én klon for hele
 * bogen, ét kapitel ad gangen, afsnit for afsnit, samlet til én mp3 pr.
 * kapitel. Kapitler med lyd springes over, så et nyt forsøg fortsætter. Vil
 * ElevenLabs ikke læse et afsnit op, læses resten op, og brugeren får et
 * forslag til det. Lyden har sit eget loft (audioBudget); loftet på $15 gælder
 * teksten.
 */
@Injectable()
export class BookVoicing {
  private readonly logger = new Logger(BookVoicing.name);
  private readonly storage = supabase.storage;

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.chapterRequests) private readonly requests: Queue<ChapterRequestJob>,
  ) {}

  async run(job: Job): Promise<void> {
    const { bookId } = BookAudioJobSchema.parse(job.data);
    let rows = await this.load(bookId);
    if (rows.length === 0) return;
    try {
      // Forfra, til intet venter: et kapitel, brugeren godkender imens, kommer med.
      while (rows.some(waits)) {
        await this.voicePending(bookId, rows);
        rows = await this.load(bookId);
      }
    } catch (err) {
      if (isFinalFailure(job, err)) await this.fail(bookId, err);
      throw err;
    }
    // Et afvist afsnit venter på brugeren, så bogen er ikke klar endnu.
    if (rows.some((row) => row.status !== 'ready')) return;
    const [finished] = await this.db
      .update(books)
      .set({ status: 'ready' })
      .where(and(eq(books.id, bookId), ne(books.status, 'ready')))
      .returning({ id: books.id });
    this.logger.log(`Voiced book ${bookId}: ${rows.length} chapters`);
    // Kun den kørsel, der gør bogen færdig, sender mailen.
    if (finished) await sendBookMail(this.db, bookId, 'ready');
  }

  load(bookId: string) {
    return this.db
      .select({
        rowId: chapterAudio.id,
        chapterId: chapterAudio.chapterId,
        voice: chapterAudio.voice,
        status: chapterAudio.status,
        blockedParagraphIds: chapterAudio.blockedParagraphIds,
        blockCount: chapterAudio.blockCount,
        title: bookChapters.title,
        content: bookChapters.content,
        version: bookChapters.version,
      })
      .from(chapterAudio)
      .innerJoin(bookChapters, eq(bookChapters.id, chapterAudio.chapterId))
      .where(eq(chapterAudio.bookId, bookId))
      .orderBy(asc(bookChapters.index));
  }

  // Kapitlerne uden lyd. En fejl i ét stopper ikke de næste; den kastes til sidst.
  private async voicePending(bookId: string, rows: Row[]) {
    const length = (row: Row) => audioSegments(row).reduce((total, segment) => total + segment.text.length, 0);
    // Et afvist kapitel læses op igen, så loftet hæves med dets længde hver gang.
    // "Prøv oplæsningen igen" i admin giver plads til hele bogen én gang mere,
    // ellers kunne fejlede forsøg have brugt det, der mangler.
    const retries = await this.db.$count(
      adminActions,
      and(eq(adminActions.targetId, bookId), eq(adminActions.action, 'audio_retried')),
    );
    const budget = audioBudget(
      rows.reduce((total, row) => total + length(row) * (1 + row.blockCount + retries), 0),
    );

    const read = async (voiceId: string) => {
      let failure: unknown;
      for (const chapter of rows.filter(waits)) {
        try {
          await this.voiceChapter(bookId, chapter, voiceId, budget);
        } catch (err) {
          if (err instanceof UnrecoverableError) throw err;
          failure ??= err;
        }
      }
      if (failure) throw failure;
    };
    const voice: SampleVoice = rows[0]!.voice;
    if (voice === 'own') await withOwnClone(this.db, this.storage, bookId, read);
    else await read(STOCK_VOICE_IDS[voice]);
  }

  private async voiceChapter(bookId: string, chapter: Row, voiceId: string, budget: number) {
    const segments = audioSegments(chapter);
    const dir = await mkdtemp(join(tmpdir(), 'book-audio-'));
    try {
      const rejected = new Set<string>();
      const spoken = [];
      for (const [i, segment] of segments.entries()) {
        await this.checkBudget(bookId, budget);
        const speech = await this.speakSegment(voiceId, segment.text, {
          previousText: segments[i - 1]?.text,
          nextText: segments[i + 1]?.text,
        });
        if (!speech) {
          rejected.add(segment.paragraphId);
          continue;
        }
        const file = join(dir, `${i}.mp3`);
        await writeFile(file, speech.audio);
        spoken.push({
          file,
          paragraphId: segment.paragraphId,
          offset: segment.offset,
          words: toWords(segment.text, speech.alignment),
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
      const blocked = chapter.content.map((p) => p.id).filter((id) => rejected.has(id));
      // Et langt afsnit er delt i flere segmenter; er ét afvist, udelades hele afsnittet.
      const read = spoken.filter((part) => !rejected.has(part.paragraphId));
      const parts = read.map((part, i) => {
        const pauseMs = pauseAfter(part.paragraphId, read[i + 1]?.paragraphId);
        return { ...part, pauseMs, durationMs: part.durationMs + pauseMs };
      });
      // Afvises alt, er det næppe teksten, så det er en almindelig fejl.
      if (parts.length === 0 || (blocked.length > 1 && blocked.length === chapter.content.length)) {
        throw new Error('Every paragraph was rejected');
      }
      const output = join(dir, `${randomUUID()}.mp3`);
      await concatMp3(parts, output);
      const path = `${bookId}/chapters/${chapter.chapterId}.mp3`;
      const { error } = await this.storage
        .from(BOOK_AUDIO_BUCKET)
        .upload(path, await readFile(output), { contentType: 'audio/mpeg', upsert: true });
      if (error) throw error;
      const audio = {
        storagePath: path,
        durationMs: parts.reduce((total, part) => total + part.durationMs, 0),
        words: joinTimings(parts),
      };
      if (blocked.length > 0) return await this.block(bookId, chapter, blocked, audio);
      await this.db
        .update(chapterAudio)
        .set({ ...audio, status: 'ready', error: null })
        .where(eq(chapterAudio.id, chapter.rowId));
      if (rejected.has('title')) {
        await this.tellSupport(bookId, chapter.chapterId, 'Titlen kunne ikke læses op, så lyden er uden den.');
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  // Afvises et afsnit, kan det være teksten før eller efter, der er problemet.
  private async speakSegment(voiceId: string, text: string, context: SpeakContext) {
    try {
      return await speak(voiceId, text, context);
    } catch (err) {
      if (!(err instanceof TextRejectedError)) throw err;
    }
    try {
      return await speak(voiceId, text);
    } catch (err) {
      if (err instanceof TextRejectedError) return null;
      throw err;
    }
  }

  // Kapitlet venter på brugeren. Første gang laver AI'en et forslag til de
  // afviste afsnit (ChapterRequestProcessor); anden gang hjælper support.
  private async block(
    bookId: string,
    chapter: Row,
    blockedParagraphIds: string[],
    audio: Pick<typeof chapterAudio.$inferInsert, 'storagePath' | 'durationMs' | 'words'>,
  ) {
    const requestId = randomUUID();
    const first = chapter.blockCount === 0;
    await this.db.transaction(async (tx) => {
      await tx
        .update(chapterAudio)
        .set({
          ...audio,
          status: 'failed',
          blockedParagraphIds,
          blockCount: chapter.blockCount + 1,
          error: 'content_against_policy',
        })
        .where(eq(chapterAudio.id, chapter.rowId));
      if (first) {
        await tx.insert(chapterRequests).values({
          id: requestId,
          chapterId: chapter.chapterId,
          input: 'text',
          wish: '',
          audioBlocked: true,
          baseVersion: chapter.version,
        });
      }
    });
    if (first) await this.requests.add('chapter-request', { requestId }, chapterRequestJob(requestId));
    else await this.tellSupport(bookId, chapter.chapterId, 'Et afsnit blev afvist igen, efter at brugeren rettede det.');
  }

  // Kun id'er, aldrig bogens tekst (docs/RETENTION.md).
  private async tellSupport(bookId: string, chapterId: string, message: string) {
    await sendMail({
      to: SUPPORT_EMAIL,
      subject: `Oplæsningen mangler noget: ${bookId}`,
      text: `${message}\n\nBog: ${bookId}\nKapitel: ${chapterId}`,
    });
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
    const message = errorMessage(err);
    await this.db
      .update(chapterAudio)
      .set({ status: 'failed', error: message })
      .where(
        and(
          eq(chapterAudio.bookId, bookId),
          ne(chapterAudio.status, 'ready'),
          sql`${chapterAudio.blockedParagraphIds} = '[]'::jsonb`,
        ),
      );
    await sendMail({
      to: SUPPORT_EMAIL,
      subject: `Oplæsningen fejlede: ${bookId}`,
      text: `Oplæsningen af bogen ${bookId} fejlede efter sidste forsøg. Fejlen står i chapter_audio.error.`,
    });
  }
}
