import { Logger } from '@nestjs/common';
import { books, voices, type Db } from '@storvify/db';
import { VOICE_SAMPLE_BUCKET, type SampleVoice, type SampleWord } from '@storvify/shared';
import type { createClient } from '@supabase/supabase-js';
import { eq } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { normalizeNumbers } from './danish-numbers';

/**
 * Kaldene til ElevenLabs, som teaseren og hele bogens oplæsning deler
 * (docs/BOOK_PIPELINE.md, "Oplæsning").
 */

const ELEVENLABS = 'https://api.elevenlabs.io/v1';
export const MODEL = 'eleven_v4';

const logger = new Logger('ElevenLabs');

type StorageClient = ReturnType<typeof createClient>['storage'];

// Storvifys faste stemmer fra ElevenLabs' standardstemmer. Skal lyttes
// igennem på dansk og evt. skiftes til stemmer fra Voice Library.
export const STOCK_VOICE_IDS: Record<Exclude<SampleVoice, 'own'>, string> = {
  ida: 'XrExE9yKIg1WjnnlVkGX',
  mads: 'onwK4e9ZLuTAKqWW03F9',
};

export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

/** ElevenLabs vil ikke læse teksten op. Et nyt forsøg med samme tekst hjælper ikke. */
export class TextRejectedError extends Error {}

/** Teksten før og efter, så tonefaldet hænger sammen mellem afsnittene. */
export interface SpeakContext {
  previousText?: string;
  nextText?: string;
}

// 192 kbps kræver ElevenLabs Creator eller højere; på en lavere plan afvises kaldet.
// Tal skrives ud som danske ord, før teksten sendes (ElevenLabs udtaler fx 1962
// forkert). Tiderne, der returneres, passer til den tekst, der blev givet ind.
export async function speak(
  voiceId: string,
  text: string,
  context: SpeakContext = {},
): Promise<{ audio: Buffer; alignment: Alignment }> {
  const { spoken, spokenIndex } = normalizeNumbers(text);
  const response = await fetch(
    `${ELEVENLABS}/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_192`,
    {
      method: 'POST',
      headers: { 'xi-api-key': ENV.ELEVENLABS_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        text: spoken,
        model_id: MODEL,
        previous_text: context.previousText && normalizeNumbers(context.previousText).spoken,
        next_text: context.nextText && normalizeNumbers(context.nextText).spoken,
      }),
    },
  );
  if (!response.ok) {
    const body = await response.text();
    const message = `Text to speech failed with ${response.status}: ${body}`;
    if (response.status === 403 && body.includes('content_against_policy')) throw new TextRejectedError(message);
    throw new Error(message);
  }
  const body = (await response.json()) as { audio_base64: string; alignment: Alignment };
  return { audio: Buffer.from(body.audio_base64, 'base64'), alignment: toOriginalText(body.alignment, spokenIndex) };
}

// Flytter tiderne fra den talte tekst tilbage til tegnene i den viste tekst.
function toOriginalText(alignment: Alignment, index: { first: number[]; last: number[] }): Alignment {
  const starts = alignment.character_start_times_seconds;
  const ends = alignment.character_end_times_seconds;
  return {
    characters: index.first.map((from) => alignment.characters[from] ?? ''),
    character_start_times_seconds: index.first.map((from) => starts[from] ?? starts.at(-1) ?? 0),
    character_end_times_seconds: index.last.map((to) => ends[to] ?? ends.at(-1) ?? 0),
  };
}

// Tiderne kommer pr. tegn i teksten. Et ord får første tegns start og sidste
// tegns slut.
export function toWords(text: string, alignment: Alignment): SampleWord[] {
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

const CLONE_PREFIX = 'storvify-';

/** Klonens navn: bogen og hvornår den blev lavet, så oprydningen kan se alderen. */
function cloneName(bookId: string): string {
  return `${CLONE_PREFIX}${bookId}-${Date.now()}`;
}

/** Bogen og tidspunktet ud af et klonnavn, eller null for andre stemmer. */
export function parseCloneName(name: string): { bookId: string; createdAt: number } | null {
  const match = /^storvify-([0-9a-f-]{36})-(\d+)$/.exec(name);
  return match ? { bookId: match[1]!, createdAt: Number(match[2]) } : null;
}

// Klonen laves af bogens skabers stemmeprøve og slettes, uanset hvordan det går
// (docs/DOMAIN.md, "Stemmen").
export async function withOwnClone<T>(
  db: Db,
  storage: StorageClient,
  bookId: string,
  use: (voiceId: string) => Promise<T>,
): Promise<T> {
  const [owner] = await db
    .select({ samplePath: voices.samplePath })
    .from(books)
    .innerJoin(voices, eq(voices.userId, books.creatorId))
    .where(eq(books.id, bookId));
  if (!owner?.samplePath) throw new Error('The book has no voice sample');
  const { data: sample, error } = await storage.from(VOICE_SAMPLE_BUCKET).download(owner.samplePath);
  if (error) throw error;

  const form = new FormData();
  form.append('name', cloneName(bookId));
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
    if (!(await deleteVoice(voiceId))) logger.error(`Could not delete clone ${voiceId}`);
  }
}

export async function deleteVoice(voiceId: string): Promise<boolean> {
  const removed = await fetch(`${ELEVENLABS}/voices/${voiceId}`, {
    method: 'DELETE',
    headers: { 'xi-api-key': ENV.ELEVENLABS_API_KEY },
  });
  return removed.ok;
}

/** Vores kloner på kontoen (navne fra cloneName). */
export async function listClones(): Promise<{ voiceId: string; bookId: string; createdAt: number }[]> {
  const response = await fetch(`${ELEVENLABS}/voices`, {
    headers: { 'xi-api-key': ENV.ELEVENLABS_API_KEY },
  });
  if (!response.ok) throw new Error(`Listing voices failed with ${response.status}`);
  const { voices } = (await response.json()) as { voices: { voice_id: string; name: string }[] };
  return voices.flatMap((voice) => {
    const parsed = parseCloneName(voice.name);
    return parsed ? [{ voiceId: voice.voice_id, ...parsed }] : [];
  });
}
