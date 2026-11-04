import { z } from 'zod';

/** Hvor langt et emne i interviewet er (designet "Din historie"). */
export const TopicStatusSchema = z.enum(['todo', 'active', 'done']);
export type TopicStatus = z.infer<typeof TopicStatusSchema>;

/**
 * Oversigten over bogens historie: emnerne fra skabelonen og hvor langt
 * interviewet er. Et emne er `done`, når det har mindst ét svar; `active`
 * bruges, når interview-agenten afgør dækningen (#14). `prompts` er emnets
 * ledende spørgsmål fra skabelonen.
 */
export const BookStorySchema = z.object({
  topics: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      prompts: z.array(z.string()),
      status: TopicStatusSchema,
    }),
  ),
  answerCount: z.number().int().min(0),
});
export type BookStory = z.infer<typeof BookStorySchema>;
