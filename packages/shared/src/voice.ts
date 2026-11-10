import { z } from 'zod';

/**
 * Oplæsningen med brugerens egen stemme (docs/DOMAIN.md, "Samtykke" og
 * "Stemmen"). Brugeren giver samtykke 2 og indtaler en stemmeprøve, eller
 * vælger kun tekst. Selve kloningen og lyden laves i et lydjob, som ikke er
 * bygget endnu.
 */

/** voice: bogen læses op med brugerens stemme. text: bogen får ingen lyd. */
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

export const BookVoiceSchema = z.object({
  // Brugerens valg for bogen, eller null før der er valgt.
  readAloud: ReadAloudSchema.nullable(),
  // Brugerens gemte stemmeprøve, eller null. Stemmen hører til brugeren, ikke bogen.
  sample: z.object({ durationMs: z.number().int().min(0) }).nullable(),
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
