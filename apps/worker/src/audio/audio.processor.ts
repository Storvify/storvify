import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { audioTracks, bookChapters, books, voices, type Db } from '@storvify/db';
import {
  BOOK_AUDIO_BUCKET,
  QUEUES,
  TeaserAudioJobSchema,
  teaserText,
  VOICE_SAMPLE_BUCKET,
  type SampleVoice,
  type SampleWord,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Job } from 'bullmq';
import { and, asc, eq } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { bookAiHooks, isFinalFailure } from '../ai/budget';
import { DB } from '../db/db.module';

const ELEVENLABS = 'https://api.elevenlabs.io/v1';
const MODEL = 'eleven_multilingual_v2';
// USD pr. 1000 tegn på vores plan (elevenlabs.io/pricing/api), til ai_usage.
const PRICE_PER_1000_CHARS = 0.3;

// Storvifys faste stemmer fra ElevenLabs' standardstemmer. Skal lyttes
// igennem på dansk og evt. skiftes til stemmer fra Voice Library.
const STOCK_VOICE_IDS: Record<Exclude<SampleVoice, 'own'>, string> = {
  ida: 'XrExE9yKIg1WjnnlVkGX',
  mads: 'onwK4e9ZLuTAKqWW03F9',
};

interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

/**
 * Smagsprøvens teaser (docs/BOOK_PIPELINE.md, "Oplæsning"): begyndelsen af
 * kapitel 1 læst op med én stemme, med tider pr. ord til fremhævningen. Egen
 * stemme klones fra stemmeprøven i jobbet og slettes igen i `finally`, så en
 * klon kun lever her (docs/DOMAIN.md, "Stemmen").
 */
@Processor(QUEUES.audio)
export class AudioProcessor extends WorkerHost {
  private readonly logger = new Logger(AudioProcessor.name);
  private readonly storage = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage;

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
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
          ? await this.withClone(bookId, (voiceId) => speak(voiceId, text))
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
        cost: ((text.length / 1000) * PRICE_PER_1000_CHARS).toFixed(6),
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

  // Klonen laves af bogens skabers stemmeprøve og slettes, uanset hvordan det går.
  private async withClone<T>(bookId: string, use: (voiceId: string) => Promise<T>): Promise<T> {
    const [owner] = await this.db
      .select({ samplePath: voices.samplePath })
      .from(books)
      .innerJoin(voices, eq(voices.userId, books.creatorId))
      .where(eq(books.id, bookId));
    if (!owner?.samplePath) throw new Error('The book has no voice sample');
    const { data: sample, error } = await this.storage
      .from(VOICE_SAMPLE_BUCKET)
      .download(owner.samplePath);
    if (error) throw error;

    const form = new FormData();
    form.append('name', `storvify-${bookId}`);
    form.append('files', sample, owner.samplePath.split('/').pop());
    const response = await fetch(`${ELEVENLABS}/voices/add`, {
      method: 'POST',
      headers: { 'xi-api-key': ENV.ELEVENLABS_API_KEY },
      body: form,
    });
    if (!response.ok) {
      throw new Error(`Voice clone failed with ${response.status}: ${await response.text()}`);
    }
    const { voice_id: voiceId } = (await response.json()) as { voice_id: string };
    try {
      return await use(voiceId);
    } finally {
      const removed = await fetch(`${ELEVENLABS}/voices/${voiceId}`, {
        method: 'DELETE',
        headers: { 'xi-api-key': ENV.ELEVENLABS_API_KEY },
      });
      if (!removed.ok) this.logger.error(`Could not delete clone ${voiceId}: ${removed.status}`);
    }
  }
}

// 192 kbps kræver ElevenLabs Creator eller højere; på en lavere plan afvises kaldet.
async function speak(voiceId: string, text: string): Promise<{ audio: Buffer; alignment: Alignment }> {
  const response = await fetch(
    `${ELEVENLABS}/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_192`,
    {
      method: 'POST',
      headers: { 'xi-api-key': ENV.ELEVENLABS_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ text, model_id: MODEL }),
    },
  );
  if (!response.ok) {
    throw new Error(`Text to speech failed with ${response.status}: ${await response.text()}`);
  }
  const body = (await response.json()) as { audio_base64: string; alignment: Alignment };
  return { audio: Buffer.from(body.audio_base64, 'base64'), alignment: body.alignment };
}

// Tiderne kommer pr. tegn i teksten. Et ord får første tegns start og sidste
// tegns slut.
function toWords(text: string, alignment: Alignment): SampleWord[] {
  const starts = alignment.character_start_times_seconds;
  const ends = alignment.character_end_times_seconds;
  const last = Math.min(starts.length, ends.length) - 1;
  if (last < 0) return [];
  return [...text.matchAll(/\S+/g)].map((match) => {
    const from = match.index;
    const to = from + match[0].length;
    return {
      from,
      to,
      start: starts[Math.min(from, last)] ?? 0,
      end: ends[Math.min(to - 1, last)] ?? 0,
    };
  });
}
