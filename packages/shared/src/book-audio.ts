import { z } from 'zod';
import {
  AudioTrackStatusSchema,
  SampleVoiceSchema,
  SampleWordSchema,
  STOCK_VOICES,
  type SampleWord,
} from './sample';

// Lyden til hele bogen (docs/superpowers/plans/2026-11-14-book-voicing.md) og
// afspilleren (docs/superpowers/plans/2026-11-15-bogafspiller.md). Typerne
// følger planen for oplæsningen, så api'en kan levere dem uændret.

/** USD pr. 1000 tegn på vores ElevenLabs-plan (elevenlabs.io/pricing/api). */
export const AUDIO_PRICE_PER_1000_CHARS = 0.3;

/** ElevenLabs tager ca. 10.000 tegn pr. kald; vi holder os under med luft. */
export const MAX_SEGMENT_CHARS = 9000;

export interface AudioSegment {
  // Afsnittets id, eller 'title' for kapitlets titel.
  paragraphId: string;
  // Hvor i afsnittets tekst segmentet starter (et langt afsnit deles).
  offset: number;
  text: string;
}

/**
 * Et kapitel læses op segment for segment (docs/BOOK_PIPELINE.md, "Oplæsning"):
 * titlen og hvert afsnit; et afsnit over MAX_SEGMENT_CHARS deles ved sidste
 * sætning før grænsen.
 */
export function audioSegments(chapter: {
  title: string;
  content: { id: string; text: string }[];
}): AudioSegment[] {
  const segments: AudioSegment[] = [{ paragraphId: 'title', offset: 0, text: chapter.title }];
  for (const paragraph of chapter.content) {
    let offset = 0;
    while (offset < paragraph.text.length) {
      const rest = paragraph.text.slice(offset);
      if (rest.length <= MAX_SEGMENT_CHARS) {
        segments.push({ paragraphId: paragraph.id, offset, text: rest });
        break;
      }
      const window = rest.slice(0, MAX_SEGMENT_CHARS);
      const end = Math.max(window.lastIndexOf('. '), window.lastIndexOf('! '), window.lastIndexOf('? '));
      const cut = end > 0 ? end + 1 : MAX_SEGMENT_CHARS;
      segments.push({ paragraphId: paragraph.id, offset, text: rest.slice(0, cut) });
      offset += cut;
      while (paragraph.text[offset] === ' ') offset += 1;
    }
  }
  return segments;
}

/** Et ord i et kapitel: tegnene from-to i afsnittet `paragraphId` ('title' er titlen). */
export const ChapterWordSchema = SampleWordSchema.extend({ paragraphId: z.string() });
export type ChapterWord = z.infer<typeof ChapterWordSchema>;

/** Segmenternes ord som ét kapitel: tider efter de foregående segmenter, tegn efter offset. */
export function joinTimings(
  parts: { paragraphId: string; offset: number; words: SampleWord[]; durationMs: number }[],
): ChapterWord[] {
  const words: ChapterWord[] = [];
  let elapsed = 0;
  for (const part of parts) {
    const shift = elapsed / 1000;
    for (const word of part.words) {
      words.push({
        paragraphId: part.paragraphId,
        from: word.from + part.offset,
        to: word.to + part.offset,
        start: word.start + shift,
        end: word.end + shift,
      });
    }
    elapsed += part.durationMs;
  }
  return words;
}

/** Lydens loft for en bog i USD: den forventede pris for tegnene plus 20 %. */
export function audioBudget(chars: number): number {
  return (chars / 1000) * AUDIO_PRICE_PER_1000_CHARS * 1.2;
}

export const StockVoiceSchema = z.enum(STOCK_VOICES);
export type StockVoice = z.infer<typeof StockVoiceSchema>;

/** Valget af Ida eller Mads. Ældre apps sender ingen body; så bliver det Ida. */
export const ChooseStockVoiceSchema = z.object({ voice: StockVoiceSchema.optional() }).default({});
export type ChooseStockVoice = z.infer<typeof ChooseStockVoiceSchema>;

/**
 * Afsnit, ElevenLabs ikke vil læse op, med et forslag til hvert. `preparing`:
 * forslaget er på vej. `ask`: brugeren vælger. `support`: afvist igen, så vi
 * hjælper, men brugeren kan stadig rette eller springe over.
 */
export const BlockedAudioSchema = z.object({
  state: z.enum(['preparing', 'ask', 'support']),
  paragraphs: z.array(z.object({ id: z.string(), text: z.string(), suggestion: z.string().nullable() })),
});
export type BlockedAudio = z.infer<typeof BlockedAudioSchema>;

/** Brugerens svar: spring afsnittene over i lyden, eller godkend en ny tekst til dem. */
export const ResolveBlockedSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('skip') }),
  z.object({
    action: z.literal('approve'),
    paragraphs: z
      .array(z.object({ id: z.string(), text: z.string().trim().min(1).max(MAX_SEGMENT_CHARS) }))
      .min(1),
  }),
]);
export type ResolveBlocked = z.infer<typeof ResolveBlockedSchema>;

/** Bogens oplæsning: stemmen og status pr. kapitel. */
export const BookAudioSchema = z.object({
  voice: SampleVoiceSchema,
  chapters: z.array(
    z.object({
      chapterId: z.string().uuid(),
      index: z.number().int().min(0),
      title: z.string(),
      status: AudioTrackStatusSchema,
      // Kun til skaberen. Default, så en ny app tåler en ældre api.
      blocked: BlockedAudioSchema.nullable().default(null),
    }),
  ),
});
export type BookAudio = z.infer<typeof BookAudioSchema>;

/** Et kapitels lyd til afspilleren: signeret url, længde og tider pr. ord. */
export const ChapterTrackSchema = z.object({
  url: z.string(),
  durationMs: z.number().int().min(0),
  words: z.array(ChapterWordSchema),
});
export type ChapterTrack = z.infer<typeof ChapterTrackSchema>;

/** En sætning i kapitlet: tegnene from-to i afsnittet `paragraphId`. */
export interface Sentence {
  paragraphId: string;
  from: number;
  to: number;
  text: string;
}

/**
 * Kapitlet som sætninger, titlen først, sådan som det læses op. En sætning
 * slutter efter . ! ? eller …, evt. efterfulgt af et anførselstegn, når der
 * kommer mellemrum bagefter.
 */
export function sentences(chapter: {
  title: string;
  paragraphs: readonly { id: string; text: string }[];
}): Sentence[] {
  const parts = [{ id: 'title', text: chapter.title }, ...chapter.paragraphs];
  const result: Sentence[] = [];
  for (const part of parts) {
    for (const match of part.text.matchAll(/\S.*?(?:[.!?…]+["'»”]?(?=\s)|$)/gs)) {
      const text = match[0].trim();
      if (text) result.push({ paragraphId: part.id, from: match.index, to: match.index + text.length, text });
    }
  }
  return result;
}

/**
 * Sætningen, der læses op ved `time` (sekunder): den, der rummer det første
 * ord, som ikke er slut endnu. Efter sidste ord er det den sidste sætning.
 */
export function currentSentence(list: Sentence[], words: ChapterWord[], time: number): number {
  if (list.length === 0) return -1;
  const word = words.find((w) => time < w.end) ?? words.at(-1);
  if (!word) return 0;
  const index = list.findIndex(
    (s) => s.paragraphId === word.paragraphId && word.from >= s.from && word.from < s.to,
  );
  return index === -1 ? 0 : index;
}

/** Hvornår sætningen begynder (sekunder): dens første ords start. */
export function sentenceStart(sentence: Sentence, words: ChapterWord[]): number | null {
  const word = words.find(
    (w) => w.paragraphId === sentence.paragraphId && w.from >= sentence.from && w.from < sentence.to,
  );
  return word ? word.start : null;
}
