import { z } from 'zod';
import { countWords } from './writing';

/**
 * Oplæsningen med brugerens egen stemme (docs/DOMAIN.md, "Samtykke" og
 * "Stemmen"). Brugeren giver samtykke 2 før mini-guiden eller på smagsprøven.
 * Stemmeprøven klippes ud af interviewets lydsvar, eller indtales guidet.
 */

/**
 * voice: bogen læses op med brugerens egen stemme. text: ikke egen stemme,
 * men en af Storvifys (Ida eller Mads). Navnet er fra før, hvor det betød kun
 * tekst; det er en databaseværdi og ændres ikke.
 */
export const ReadAloudSchema = z.enum(['voice', 'text']);
export type ReadAloud = z.infer<typeof ReadAloudSchema>;

/**
 * Versionen af samtykketeksten til stemmen, som gemmes med samtykket.
 * Udkast: en jurist skal læse teksten, før den er endelig (docs/STORY_FLOW.md).
 */
export const VOICE_CONSENT_VERSION = '2026-11-09-udkast';

/** Privat bucket til stemmeprøver: `{brugerId}/{prøveId}.{endelse}`. */
export const VOICE_SAMPLE_BUCKET = 'voice-samples';

/** Stemmeprøven skal være lang nok til en klon (1-2 minutter er bedst). */
export const MIN_VOICE_SAMPLE_SECONDS = 30;

/** Så meget lyd klippes ud af interviewet til stemmeprøven. */
export const VOICE_SAMPLE_TARGET_SECONDS = 120;

// Nok til et til to minutters oplæsning.
const PASSAGE_WORDS = 150;

/**
 * Det stykke, brugeren læser op til stemmeprøven: hele afsnit fra bogens
 * begyndelse, indtil der er ca. 150 ord, så brugeren læser sine egne ord.
 */
export function voicePassage(chapters: readonly { paragraphs: readonly { text: string }[] }[]): string[] {
  const passage: string[] = [];
  let words = 0;
  for (const { text } of chapters.flatMap((chapter) => chapter.paragraphs)) {
    if (words >= PASSAGE_WORDS) break;
    passage.push(text);
    words += countWords(text);
  }
  return passage;
}

export interface SampleSource {
  id: string;
  durationMs: number;
}

/**
 * Hvilke lydsvar stemmeprøven klippes af: de længste først, indtil der er
 * VOICE_SAMPLE_TARGET_SECONDS. Null, når der samlet er under minSeconds.
 * Under interviewet ventes der på hele prøven (VOICE_SAMPLE_TARGET_SECONDS),
 * fordi den rå lyd slettes, når prøven er klippet. På smagsprøven klippes
 * det, der er, hvis det er mindst MIN_VOICE_SAMPLE_SECONDS. Bruges af api'en
 * ("er der nok lyd?") og workeren.
 */
export function pickSampleAnswers(
  answers: SampleSource[],
  minSeconds: number = MIN_VOICE_SAMPLE_SECONDS,
): string[] | null {
  const sorted = [...answers].sort((a, b) => b.durationMs - a.durationMs);
  const picked: string[] = [];
  let total = 0;
  for (const answer of sorted) {
    if (total >= VOICE_SAMPLE_TARGET_SECONDS * 1000) break;
    picked.push(answer.id);
    total += answer.durationMs;
  }
  return total >= minSeconds * 1000 ? picked : null;
}

/**
 * Hvorfor en stemmeprøve blev afvist: quiet = stemmen er for svag, noisy = for
 * meget støj i forhold til stemmen. En klon af sådan en prøve lyder dårligt.
 */
export const VoiceSampleIssueSchema = z.enum(['quiet', 'noisy']);
export type VoiceSampleIssue = z.infer<typeof VoiceSampleIssueSchema>;

/** Længden af et måleudsnit i sekunder, når lydniveauet måles. */
export const VOICE_LEVEL_WINDOW_SECONDS = 0.05;

// Grænserne er et første bud og skal justeres efter rigtige optagelser.
// Stemmen: de højeste 10 % af udsnittene. Under -40 dBFS er stemmen for svag.
const MIN_VOICE_DBFS = -40;
// Støjen: de stilleste 15 % af udsnittene, pauserne mellem ordene. Er stemmen
// under 15 dB over støjen, er rummet for larmende.
const MIN_VOICE_OVER_NOISE_DB = 15;

/**
 * Tjekker stemmeprøvens lydniveau ud fra RMS-niveauet (dBFS) for hvert
 * udsnit af VOICE_LEVEL_WINDOW_SECONDS. Null, når prøven er god nok. Samme
 * regel i workeren (prøven fra interviewet) og i appen (den guidede optagelse).
 */
export function checkVoiceLevels(levels: number[]): VoiceSampleIssue | null {
  const sorted = levels.filter((level) => !Number.isNaN(level)).map((level) => Math.max(level, -120));
  if (sorted.length === 0) return 'quiet';
  sorted.sort((a, b) => a - b);
  const at = (share: number) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))]!;
  const voice = at(0.9);
  const noise = at(0.15);
  if (voice < MIN_VOICE_DBFS) return 'quiet';
  if (voice - noise < MIN_VOICE_OVER_NOISE_DB) return 'noisy';
  return null;
}

export const BookVoiceSchema = z.object({
  // Brugerens valg for bogen, eller null før der er valgt.
  readAloud: ReadAloudSchema.nullable(),
  // Kontoen har givet samtykke 2.
  consented: z.boolean(),
  // Stemmeprøven klippes ud af interviewet lige nu.
  extracting: z.boolean(),
  // Brugerens gemte stemmeprøve, eller null. Stemmen hører til brugeren, ikke bogen.
  sample: z.object({ durationMs: z.number().int().min(0) }).nullable(),
  // Prøven fra interviewet blev afvist i kvalitetstjekket, og der er ingen
  // prøve; brugeren skal indtale. Mangler i svar fra en ældre api.
  issue: VoiceSampleIssueSchema.nullable().optional(),
});
export type BookVoice = z.infer<typeof BookVoiceSchema>;

/** Prøven sendes som body; samtykkets version og længden står i query'en. */
export const SaveVoiceSampleSchema = z.object({
  consentVersion: z.literal(VOICE_CONSENT_VERSION),
  durationMs: z.coerce
    .number()
    .int()
    .min(MIN_VOICE_SAMPLE_SECONDS * 1000)
    .max(10 * 60 * 1000),
});
export type SaveVoiceSample = z.infer<typeof SaveVoiceSampleSchema>;

/** Samtykke 2 uden en optagelse; prøven klippes ud af interviewet. */
export const SaveVoiceConsentSchema = z.object({
  consentVersion: z.literal(VOICE_CONSENT_VERSION),
});
export type SaveVoiceConsent = z.infer<typeof SaveVoiceConsentSchema>;
