import { z } from 'zod';
import { FollowUpReportVerdictSchema } from './follow-ups';

/**
 * Meldinger om bogens tekst (docs/BOOK_PIPELINE.md, "Meldinger om teksten").
 * not_said: fortælleren har ikke sagt det. offensive: teksten er stødende.
 * harms_person: den krænker en person. Google Play kræver, at AI-tekst kan
 * anmeldes inde i appen.
 */
export const ChapterReportReasonSchema = z.enum(['not_said', 'offensive', 'harms_person', 'other']);
export type ChapterReportReason = z.infer<typeof ChapterReportReasonSchema>;

/** Længste tekst til en melding med grunden "Noget andet". */
export const CHAPTER_REPORT_NOTE_MAX = 500;

export const CreateChapterReportSchema = z.object({
  paragraphId: z.string().min(1).max(64),
  reason: ChapterReportReasonSchema,
  // Kun til "Noget andet". Brugerens egne ord (docs/RETENTION.md).
  note: z.string().trim().max(CHAPTER_REPORT_NOTE_MAX).optional(),
});
export type CreateChapterReport = z.infer<typeof CreateChapterReportSchema>;

/** En melding i admin. Kun det meldte afsnit, aldrig resten af bogen. */
export const AdminChapterReportSchema = z.object({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  reason: ChapterReportReasonSchema,
  // Afsnittet, som det stod, da det blev meldt.
  text: z.string(),
  note: z.string().nullable(),
  promptVersion: z.string(),
  verdict: FollowUpReportVerdictSchema.nullable(),
});
export type AdminChapterReport = z.infer<typeof AdminChapterReportSchema>;

export const AdminChapterReportListSchema = z.object({
  items: z.array(AdminChapterReportSchema),
  total: z.number().int(),
});
export type AdminChapterReportList = z.infer<typeof AdminChapterReportListSchema>;
