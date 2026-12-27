import { z } from 'zod';
import { MAX_ANSWER_SECONDS } from './interview';
import { countWords, WritingStatusSchema } from './writing';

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
  // "Det har jeg ikke sagt": ønsket er det, der er forkert i afsnittet.
  notSaid: z.boolean().optional(),
});
export type CreateChapterRequest = z.infer<typeof CreateChapterRequestSchema>;

export const SaveAudioRequestSchema = z.object({
  durationMs: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_ANSWER_SECONDS * 1000),
  paragraphId: ParagraphIdSchema,
  // Som i CreateChapterRequestSchema. Tekst, fordi den står i adressen.
  notSaid: z.stringbool().optional(),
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

/** En side i læseren: de afsnit i et kapitel, der står på siden (#65). */
export type ReaderPage = { chapterIndex: number; paragraphIds: string[] };

/**
 * Deler en færdig bog i sider til læseren. Hvert kapitel får lige så mange
 * sider som sit sidetal (`pageCount`), og afsnittene fordeles efter ord, så
 * siderne bliver lige lange. Et afsnit står på den side, hvor dets midte
 * falder, så det deles aldrig. Et afsnit på mere end en side kan derfor give
 * kapitlet en side mindre.
 */
export function readerPages(
  chapters: readonly Pick<BookChapter, 'index' | 'wordCount' | 'paragraphs'>[],
): ReaderPage[] {
  return chapters.flatMap((chapter) => {
    const count = pageCount(chapter.wordCount);
    const words = chapter.paragraphs.map((paragraph) => countWords(paragraph.text));
    const total = words.reduce((sum, n) => sum + n, 0);
    const pages: ReaderPage[] = [{ chapterIndex: chapter.index, paragraphIds: [] }];
    let before = 0;
    let current = 0;
    chapter.paragraphs.forEach((paragraph, i) => {
      const middle = before + words[i]! / 2;
      const page = total === 0 ? 0 : Math.min(count - 1, Math.floor((middle / total) * count));
      if (page > current && pages.at(-1)!.paragraphIds.length > 0) {
        pages.push({ chapterIndex: chapter.index, paragraphIds: [] });
        current = page;
      }
      pages.at(-1)!.paragraphIds.push(paragraph.id);
      before += words[i]!;
    });
    return pages;
  });
}
