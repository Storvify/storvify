import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import { audioTracks, bookChapters, type Db } from '@storvify/db';
import {
  AUDIO_PRICE_PER_1000_CHARS,
  BOOK_AUDIO_BUCKET,
  QUEUES,
  TeaserAudioJobSchema,
  teaserText,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Job, Queue } from 'bullmq';
import { and, asc, eq } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { bookAiHooks, isFinalFailure } from '../ai/budget';
import { DB } from '../db/db.module';
import { BookVoicing } from './book-voicing';
import { MODEL, speak, STOCK_VOICE_IDS, toWords, withOwnClone } from './elevenlabs';

// Køens loft: hvert job holder højst én klon, så loftet er antal stemmepladser i
// brug. Ret tallet efter ElevenLabs-planens pladser.
export const AUDIO_CONCURRENCY = 3;

/**
 * Køen audio (docs/BOOK_PIPELINE.md, "Oplæsning"): smagsprøvens teaser og
 * jobbet `book`, der læser hele bogen op (BookVoicing). Teaseren er
 * begyndelsen af kapitel 1 læst op med én stemme, med tider pr. ord til
 * fremhævningen. Egen stemme klones fra stemmeprøven i jobbet og slettes igen
 * i `finally`, så en klon kun lever her (docs/DOMAIN.md, "Stemmen").
 */
@Processor(QUEUES.audio)
export class AudioProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(AudioProcessor.name);
  private readonly storage = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage;

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.audio) private readonly queue: Queue,
    private readonly bookVoicing: BookVoicing,
  ) {
    super();
  }

  async onModuleInit() {
    await this.queue.setGlobalConcurrency(AUDIO_CONCURRENCY);
  }

  async process(job: Job): Promise<void> {
    if (job.name === 'book') return this.bookVoicing.run(job);
    return this.teaser(job);
  }

  private async teaser(job: Job): Promise<void> {
    const { bookId, voice } = TeaserAudioJobSchema.parse(job.data);
    const [track] = await this.db
      .select({ id: audioTracks.id, status: audioTracks.status })
      .from(audioTracks)
      .where(and(eq(audioTracks.bookId, bookId), eq(audioTracks.voice, voice)));
    // Slettet bog eller allerede lavet: intet at gøre.
    if (!track || track.status === 'ready') return;

    try {
      const [chapter] = await this.db
        .select({ content: bookChapters.content })
        .from(bookChapters)
        .where(eq(bookChapters.bookId, bookId))
        .orderBy(asc(bookChapters.index))
        .limit(1);
      if (!chapter) throw new Error('The book has no chapters');
      const text = teaserText(chapter.content);

      const hooks = bookAiHooks(this.db, bookId);
      await hooks.before();
      const { audio, alignment } =
        voice === 'own'
          ? await withOwnClone(this.db, this.storage, bookId, (voiceId) => speak(voiceId, text))
          : await speak(STOCK_VOICE_IDS[voice], text);
      const words = toWords(text, alignment);

      const path = `${bookId}/${track.id}.mp3`;
      const { error } = await this.storage
        .from(BOOK_AUDIO_BUCKET)
        .upload(path, audio, { contentType: 'audio/mpeg', upsert: true });
      if (error) throw error;
      await this.db
        .update(audioTracks)
        .set({
          status: 'ready',
          storagePath: path,
          durationMs: Math.round((words.at(-1)?.end ?? 0) * 1000),
          words,
          error: null,
        })
        .where(eq(audioTracks.id, track.id));
      await hooks.after('preview_teaser', {
        model: MODEL,
        inputTokens: 0,
        outputTokens: 0,
        cost: ((text.length / 1000) * AUDIO_PRICE_PER_1000_CHARS).toFixed(6),
      });
      this.logger.log(`Made the ${voice} teaser for book ${bookId}`);
    } catch (err) {
      if (isFinalFailure(job, err)) {
        await this.db
          .update(audioTracks)
          .set({ status: 'failed', error: err instanceof Error ? err.message : String(err) })
          .where(eq(audioTracks.id, track.id));
      }
      throw err;
    }
  }
}
