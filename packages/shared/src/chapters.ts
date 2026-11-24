import { z } from 'zod';
import { MAX_ANSWER_SECONDS } from './interview';
import { WritingStatusSchema } from './writing';

/**
 * Bogens tekst, som brugeren læser og godkender (docs/BOOK_PIPELINE.md,
 * "Gennemlæsning og lås"). Afsnittene har samme id'er som i book_chapters, så
 * rettelser og lyd senere peger på det samme.
 */
/**
 * Et ønske om en ændring i ét kapitel under gennemlæsningen
 * (docs/BOOK_PIPELINE.md, "Gennemlæsning og lås"). pending: i køen eller i
 * gang. proposed: Opus har et forslag, brugeren vælger Behold eller Fortryd.
 * unclear: Jev var for usikker til at gætte.
 */
export const ChapterRequestStatusSchema = z.enum([
  'pending',
  'proposed',
  'kept',
  'discarded',
  'unclear',
  'failed',
]);
export type ChapterRequestStatus = z.infer<typeof ChapterRequestStatusSchema>;

/** Et åbent ønske venter på AI'en eller på brugeren. Højst ét pr. kapitel. */
export const OPEN_REQUEST_STATUSES = ['pending', 'proposed'] as const satisfies readonly ChapterRequestStatus[];

/** Det, Jev kan vælge, at ønsket handler om. */
export const ChapterRequestActionSchema = z.enum(['shorten', 'expand', 'tone', 'facts']);
export type ChapterRequestAction = z.infer<typeof ChapterRequestActionSchema>;

export const MAX_WISH_CHARS = 1000;

// Det afsnit, brugeren har markeret, hvis ønsket gælder ét afsnit. Uden det
// vælger Jev selv afsnittene.
const ParagraphIdSchema = z.string().min(1).max(64).optional();

export const CreateChapterRequestSchema = z.object({
  wish: z.string().trim().min(1).max(MAX_WISH_CHARS),
  paragraphId: ParagraphIdSchema,
});
export type CreateChapterRequest = z.infer<typeof CreateChapterRequestSchema>;

export const SaveAudioRequestSchema = z.object({
  durationMs: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_ANSWER_SECONDS * 1000),
  paragraphId: ParagraphIdSchema,
});
export type SaveAudioRequest = z.infer<typeof SaveAudioRequestSchema>;

export const ChapterRequestSchema = z.object({
  id: z.uuid(),
  status: ChapterRequestStatusSchema,
  action: ChapterRequestActionSchema.nullable(),
  // Null, til et indtalt ønske er transskriberet.
  wish: z.string().nullable(),
  // Det markerede afsnit, eller null, når ønsket gælder hele kapitlet.
  paragraphId: z.string().nullable(),
  // Kun de ændrede afsnit, med samme id'er som i kapitlet.
  paragraphs: z.array(z.object({ id: z.string(), text: z.string() })),
});
export type ChapterRequest = z.infer<typeof ChapterRequestSchema>;

export const BookChapterSchema = z.object({
  index: z.number().int().min(0),
  title: z.string(),
  wordCount: z.number().int().min(0),
  paragraphs: z.array(z.object({ id: z.string(), text: z.string() })),
  // Det seneste ønske om en ændring, eller null.
  request: ChapterRequestSchema.nullable(),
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
