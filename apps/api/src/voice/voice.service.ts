import { randomUUID } from 'node:crypto';
import { InjectQueue } from '@nestjs/bullmq';
import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { books, interviewMessages, interviewSessions, voices, type Db } from '@storvify/db';
import {
  MIN_VOICE_SAMPLE_SECONDS,
  pickSampleAnswers,
  QUEUES,
  voiceSampleJobId,
  VOICE_SAMPLE_BUCKET,
  VOICE_SAMPLE_JOB,
  VOICE_SAMPLE_TARGET_SECONDS,
  type AudioMimeType,
  type BookVoice,
  type ChooseStockVoice,
  type SaveVoiceConsent,
  type SaveVoiceSample,
  type VoiceSampleJob,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Queue } from 'bullmq';
import { ENV } from 'varlock/env';
import { BookAudioService } from '../book-audio/book-audio.service';
import { BooksService } from '../books/books.service';
import { DB } from '../db/db.module';
import { SampleService } from '../sample/sample.service';

// En gavebog er betalt på forhånd, så den er klar, når oplæsningen er valgt.
// En købt bog bliver klar i Stripe-webhooken (SampleService.webhook).
const readyIfPaid = sql<string>`case when ${books.paidAt} is not null then 'ready' else ${books.status} end`;

const EXTENSIONS: Record<AudioMimeType, string> = {
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/ogg': 'ogg',
};

/**
 * Oplæsningen (docs/STORY_FLOW.md, "Smagsprøve og stemme"). Samtykke 2 kan
 * gives før mini-guiden eller i købsboksen på smagsprøven. Med samtykket
 * klippes stemmeprøven ud af interviewets lydsvar i workeren (voice-sample),
 * eller brugeren indtaler den guidet. Kloningen sker i lydjobbet.
 */
@Injectable()
export class VoiceService {
  // Den hemmelige nøgle, fordi bucket'en er privat og uden policies.
  private readonly samples = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(VOICE_SAMPLE_BUCKET);

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    @InjectQueue(QUEUES.voiceSample) private readonly voiceSample: Queue<VoiceSampleJob>,
    private readonly bookAudio: BookAudioService,
    private readonly sample: SampleService,
  ) {}

  async get(userId: string, bookId: string): Promise<BookVoice> {
    await this.books.getAsCreator(userId, bookId);
    const [book] = await this.db
      .select({ readAloud: books.readAloud })
      .from(books)
      .where(eq(books.id, bookId));
    const [voice] = await this.db
      .select({
        samplePath: voices.samplePath,
        durationMs: voices.sampleDurationMs,
        issue: voices.sampleIssue,
      })
      .from(voices)
      .where(eq(voices.userId, userId));
    // Jobbet fjernes ved succes og endelig fejl, så findes det, er det i gang.
    const job = await this.voiceSample.getJob(voiceSampleJobId(userId));
    return {
      readAloud: book?.readAloud ?? null,
      consented: voice !== undefined,
      extracting: job !== undefined,
      sample: voice?.samplePath ? { durationMs: voice.durationMs ?? 0 } : null,
      issue: voice?.samplePath ? null : (voice?.issue ?? null),
    };
  }

  // Stemmen vælges på smagsprøven, indtil bogen er klar (betalt og valgt).
  // Brugeren kan skifte, så tit de vil; valget gælder først ved købet.
  private async inSampleStep(userId: string, bookId: string) {
    const book = await this.books.getAsCreator(userId, bookId);
    if (book.progress.stage !== 'sample') {
      throw new ConflictException('The book is not waiting for a voice choice');
    }
  }

  // En af Storvifys stemmer (Ida eller Mads; uden valg Ida), ikke brugerens
  // egen. Lige før købet, eller lige før en gavebog åbnes. start gør intet,
  // før bogen er betalt og teksten godkendt.
  async chooseText(userId: string, bookId: string, input: ChooseStockVoice): Promise<BookVoice> {
    await this.inSampleStep(userId, bookId);
    await this.db
      .update(books)
      .set({ readAloud: 'text', stockVoice: input.voice ?? 'ida', status: readyIfPaid })
      .where(eq(books.id, bookId));
    await this.bookAudio.start(bookId);
    return this.get(userId, bookId);
  }

  // Samtykke 2 uden en optagelse (før mini-guiden eller på smagsprøven). Et
  // samtykke, der findes, ændres ikke. Er der lyd nok, klippes prøven ud: på
  // smagsprøven det, der er, før den sidste lyd slettes; ellers først når der
  // er lyd til hele prøven. Er lyden fra interviewet afvist, indtaler brugeren.
  async consent(userId: string, bookId: string, input: SaveVoiceConsent): Promise<BookVoice> {
    const book = await this.books.getAsCreator(userId, bookId);
    const full = book.progress.stage !== 'sample';
    await this.db
      .insert(voices)
      .values({ userId, consentAt: new Date(), consentVersion: input.consentVersion })
      .onConflictDoNothing({ target: voices.userId });
    const [voice] = await this.db
      .select({ samplePath: voices.samplePath, sampleIssue: voices.sampleIssue })
      .from(voices)
      .where(eq(voices.userId, userId));
    const minSeconds = full ? VOICE_SAMPLE_TARGET_SECONDS : MIN_VOICE_SAMPLE_SECONDS;
    if (!voice?.samplePath && !voice?.sampleIssue && (await this.hasEnoughAudio(userId, minSeconds))) {
      await this.voiceSample.add(
        'extract',
        { userId, full },
        { ...VOICE_SAMPLE_JOB, jobId: voiceSampleJobId(userId) },
      );
    }
    return this.get(userId, bookId);
  }

  // Egen stemme med den prøve, der findes. Lige før købet, eller lige før en
  // gavebog åbnes.
  async chooseOwn(userId: string, bookId: string): Promise<BookVoice> {
    await this.inSampleStep(userId, bookId);
    const [voice] = await this.db
      .select({ samplePath: voices.samplePath })
      .from(voices)
      .where(eq(voices.userId, userId));
    if (!voice?.samplePath) throw new ConflictException('There is no voice sample');
    await this.db
      .update(books)
      .set({ readAloud: 'voice', stockVoice: null, status: readyIfPaid })
      .where(eq(books.id, bookId));
    await this.bookAudio.start(bookId);
    return this.get(userId, bookId);
  }

  // Samme regel som liveAudio i apps/worker/src/voice-sample/voice-sample.processor.ts
  // – ret begge steder: lydsvar, der stadig ligger i Storage, fra alle brugerens
  // bøger, undtagen slettede.
  private async hasEnoughAudio(userId: string, minSeconds: number): Promise<boolean> {
    const answers = await this.db
      .select({ id: interviewMessages.id, durationMs: interviewMessages.audioDurationMs })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .innerJoin(books, eq(books.id, interviewSessions.bookId))
      .where(
        and(
          eq(books.creatorId, userId),
          isNull(books.deletedAt),
          isNotNull(interviewMessages.audioPath),
          isNull(interviewMessages.audioDeletedAt),
        ),
      );
    return (
      pickSampleAnswers(
        answers.map((a) => ({ id: a.id, durationMs: a.durationMs ?? 0 })),
        minSeconds,
      ) !== null
    );
  }

  // Samtykke 2 og stemmeprøven gemmes sammen. Filen uploades før rækken, så
  // rækken aldrig peger på en fil, der ikke findes. En tidligere prøve
  // erstattes og slettes, og en teaser med egen stemme laves om med den nye.
  // Stemmen vælges først ved købet (chooseOwn).
  async saveSample(
    userId: string,
    bookId: string,
    input: SaveVoiceSample,
    mimeType: AudioMimeType,
    audio: Buffer,
  ): Promise<BookVoice> {
    await this.inSampleStep(userId, bookId);
    const path = `${userId}/${randomUUID()}.${EXTENSIONS[mimeType]}`;
    const { error } = await this.samples.upload(path, audio, { contentType: mimeType });
    if (error) throw error;
    const [old] = await this.db
      .select({ samplePath: voices.samplePath })
      .from(voices)
      .where(eq(voices.userId, userId));
    try {
      const values = {
        consentAt: new Date(),
        consentVersion: input.consentVersion,
        samplePath: path,
        sampleDurationMs: input.durationMs,
        sampleIssue: null,
      };
      await this.db
        .insert(voices)
        .values({ userId, ...values })
        .onConflictDoUpdate({ target: voices.userId, set: values });
    } catch (err) {
      await this.samples.remove([path]);
      throw err;
    }
    if (old?.samplePath) {
      await this.samples.remove([old.samplePath]);
      await this.sample.redoOwnTeaser(bookId);
    }
    return this.get(userId, bookId);
  }
}
