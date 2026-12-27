import { z } from 'zod';

const LandingExampleTextSchema = z.object({
  chapter: z.string().min(1),
  title: z.string().min(1),
  /** Hele linjen under titlen, fx "Læst op af Grethe". */
  narrator: z.string().min(1),
  paragraphs: z.array(z.string().min(1)).min(1),
});

/**
 * "Hør et eksempel" på landingen: example.json i den offentlige bucket
 * `landing`. Den ligger ikke i repoet, som er offentligt, for fortælleren skal
 * kunne trække sit samtykke tilbage (docs/RETENTION.md).
 */
export const LandingExampleSchema = z.object({
  /** Lydfilens navn i samme bucket. */
  audio: z.string().regex(/^[\w-]+\.mp3$/),
  /**
   * Sekundet, hver sætning begynder i lydfilen, så teksten kan følges. Passer
   * antallet ikke med sætningerne, vises uddraget uden.
   */
  times: z.array(z.number().nonnegative()).optional(),
  da: LandingExampleTextSchema,
  en: LandingExampleTextSchema,
});
export type LandingExample = z.infer<typeof LandingExampleSchema>;

export const LANDING_BUCKET = 'landing';
