import { randomUUID } from 'node:crypto';
import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { books, voices, type Db } from '@storvify/db';
import {
  VOICE_SAMPLE_BUCKET,
  type AudioMimeType,
  type BookVoice,
  type SaveVoiceSample,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import { eq, sql } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { BooksService } from '../books/books.service';
import { DB } from '../db/db.module';

// En gavebog er betalt på forhånd, så den er klar, når oplæsningen er valgt.
// En købt bog bliver klar i Stripe-webhooken (SampleService.webhook).
const readyIfPaid = sql<string>`case when ${books.paidAt} is not null then 'ready' else ${books.status} end`;

const EXTENSIONS: Record<AudioMimeType, string> = {
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/ogg': 'ogg',
};

/**
 * Oplæsningen (docs/STORY_FLOW.md, "Din stemme"): når teksten er låst, giver
 * brugeren samtykke 2 og indtaler en stemmeprøve, eller vælger kun tekst.
 * Kloningen og lyden kommer i et lydjob, som ikke er bygget endnu.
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
  ) {}

  async get(userId: string, bookId: string): Promise<BookVoice> {
    await this.books.get(userId, bookId);
    const [book] = await this.db
      .select({ readAloud: books.readAloud })
      .from(books)
      .where(eq(books.id, bookId));
    const [voice] = await this.db
      .select({ samplePath: voices.samplePath, durationMs: voices.sampleDurationMs })
      .from(voices)
      .where(eq(voices.userId, userId));
    return {
      readAloud: book?.readAloud ?? null,
      sample: voice?.samplePath ? { durationMs: voice.durationMs ?? 0 } : null,
    };
  }

  // Valget gælder, når teksten er låst og der ikke er valgt endnu.
  private async inVoiceStep(userId: string, bookId: string) {
    const book = await this.books.get(userId, bookId);
    if (book.progress.stage !== 'voice' || book.progress.actor !== 'user') {
      throw new ConflictException('The book is not waiting for a voice choice');
    }
  }

  // Kun tekst: bogen får ingen lyd med egen stemme og går videre til
  // smagsprøven. Et nej her er endeligt (docs/STORY_FLOW.md, "Samtykke").
  async chooseText(userId: string, bookId: string): Promise<BookVoice> {
    await this.inVoiceStep(userId, bookId);
    await this.db
      .update(books)
      .set({ readAloud: 'text', status: readyIfPaid })
      .where(eq(books.id, bookId));
    return this.get(userId, bookId);
  }

  // Samtykke 2 og stemmeprøven gemmes sammen. Filen uploades før rækken, så
  // rækken aldrig peger på en fil, der ikke findes. En tidligere prøve
  // erstattes og slettes.
  async saveSample(
    userId: string,
    bookId: string,
    input: SaveVoiceSample,
    mimeType: AudioMimeType,
    audio: Buffer,
  ): Promise<BookVoice> {
    await this.inVoiceStep(userId, bookId);
    const path = `${userId}/${randomUUID()}.${EXTENSIONS[mimeType]}`;
    const { error } = await this.samples.upload(path, audio, { contentType: mimeType });
    if (error) throw error;
    const [old] = await this.db
      .select({ samplePath: voices.samplePath })
      .from(voices)
      .where(eq(voices.userId, userId));
    try {
      await this.db.transaction(async (tx) => {
        const values = {
          consentAt: new Date(),
          consentVersion: input.consentVersion,
          samplePath: path,
          sampleDurationMs: input.durationMs,
        };
        await tx
          .insert(voices)
          .values({ userId, ...values })
          .onConflictDoUpdate({ target: voices.userId, set: values });
        await tx
          .update(books)
          .set({ readAloud: 'voice', status: readyIfPaid })
          .where(eq(books.id, bookId));
      });
    } catch (err) {
      await this.samples.remove([path]);
      throw err;
    }
    if (old?.samplePath) await this.samples.remove([old.samplePath]);
    return this.get(userId, bookId);
  }
}
