import { z } from 'zod';
import { WritingStatusSchema } from './writing';

/**
 * Bogens tekst, som brugeren læser og godkender (docs/BOOK_PIPELINE.md,
 * "Gennemlæsning og lås"). Afsnittene har samme id'er som i book_chapters, så
 * rettelser og lyd senere peger på det samme.
 */
export const BookChapterSchema = z.object({
  index: z.number().int().min(0),
  title: z.string(),
  wordCount: z.number().int().min(0),
  paragraphs: z.array(z.object({ id: z.string(), text: z.string() })),
});
export type BookChapter = z.infer<typeof BookChapterSchema>;

export const BookChaptersSchema = z.object({
  // Skrivningens status, eller null før den er startet.
  status: WritingStatusSchema.nullable(),
  // Teksten er låst, når brugeren har godkendt den. Først derefter laves lyd.
  locked: z.boolean(),
  chapters: z.array(BookChapterSchema),
});
export type BookChapters = z.infer<typeof BookChaptersSchema>;

/** En side er ca. 250 ord (docs/BOOK_PIPELINE.md). */
export const WORDS_PER_PAGE = 250;

/** Sidetal for en tekst, mindst én side. */
export function pageCount(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / WORDS_PER_PAGE));
}
