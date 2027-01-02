import { z } from 'zod';

/** Lydfilens navn i samme bucket. */
const AudioFileSchema = z.string().regex(/^[\w-]+\.mp3$/);
/**
 * Sekundet, hver sætning begynder i lydfilen, så teksten kan følges. Passer
 * antallet ikke med sætningerne, vises uddraget uden.
 */
const SentenceTimesSchema = z.array(z.number().nonnegative());

const LandingExampleTextSchema = z.object({
  chapter: z.string().min(1),
  title: z.string().min(1),
  /** Hele linjen under titlen, fx "Læst op af Grethe". */
  narrator: z.string().min(1),
  paragraphs: z.array(z.string().min(1)).min(1),
  /** Sprogets egen lydfil og dens tider. Uden den bruges den fælles. */
  audio: AudioFileSchema.optional(),
  times: SentenceTimesSchema.optional(),
});

/**
 * "Hør et eksempel" på landingen: example.json i den offentlige bucket
 * `landing`. Den ligger ikke i repoet, som er offentligt, for fortælleren skal
 * kunne trække sit samtykke tilbage (docs/RETENTION.md).
 */
export const LandingExampleSchema = z.object({
  audio: AudioFileSchema,
  times: SentenceTimesSchema.optional(),
  da: LandingExampleTextSchema,
  en: LandingExampleTextSchema,
});
export type LandingExample = z.infer<typeof LandingExampleSchema>;

export const LANDING_BUCKET = 'landing';
