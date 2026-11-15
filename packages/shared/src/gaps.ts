import { z } from 'zod';

/**
 * Luk hullerne i Fortæl frit (docs/BOOK_PIPELINE.md, fase 1b): når der er
 * fortalt nok, finder AI'en de perioder, personer og steder, der er nævnt
 * uden en konkret episode, og foreslår få, korte spørgsmål om dem. De er
 * forslag, ikke et interview: hvert kan springes over, og bogen kan gøres
 * klar uden dem.
 */

/** finding: AI'en læser minderne. ready: spørgsmålene er klar (måske ingen). failed: kan startes igen. */
export const MemoryGapsStatusSchema = z.enum(['finding', 'ready', 'failed']);
export type MemoryGapsStatus = z.infer<typeof MemoryGapsStatusSchema>;

/** open: venter. answered: brugeren har fortalt et minde ud fra det. skipped: sprunget over. */
export const GapQuestionStatusSchema = z.enum(['open', 'answered', 'skipped']);
export type GapQuestionStatus = z.infer<typeof GapQuestionStatusSchema>;

export const GapQuestionSchema = z.object({
  id: z.string(),
  text: z.string(),
  status: GapQuestionStatusSchema,
});
export type GapQuestion = z.infer<typeof GapQuestionSchema>;

export const BookGapsSchema = z.object({
  // Null, før hullerne er søgt.
  status: MemoryGapsStatusSchema.nullable(),
  questions: z.array(GapQuestionSchema),
});
export type BookGaps = z.infer<typeof BookGapsSchema>;

/** Brugeren har svaret på et spørgsmål eller sprunget det over. */
export const UpdateGapQuestionSchema = z.object({ status: z.enum(['answered', 'skipped']) });
export type UpdateGapQuestion = z.infer<typeof UpdateGapQuestionSchema>;

/** Højst så mange spørgsmål, så det aldrig bliver et interview. */
export const MAX_GAP_QUESTIONS = 5;

/**
 * Over denne sandsynlighed fra Jev har et punkt en konkret episode. Alt
 * under, også det usikre, er et hul: et spørgsmål for meget koster intet.
 */
export const GAP_HAS_EPISODE = 0.7;

/** De største huller: punkterne uden en konkret episode, de mest sikre huller først. */
export function largestGaps<T extends { probability: number }>(points: readonly T[]): T[] {
  return points
    .filter((point) => point.probability <= GAP_HAS_EPISODE)
    .sort((a, b) => a.probability - b.probability)
    .slice(0, MAX_GAP_QUESTIONS);
}
