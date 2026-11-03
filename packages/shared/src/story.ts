import { z } from 'zod';

/** Hvor langt et emne i interviewet er (designet "Din historie"). */
export const TopicStatusSchema = z.enum(['todo', 'active', 'done']);
export type TopicStatus = z.infer<typeof TopicStatusSchema>;

/**
 * Oversigten over bogens historie: emnerne fra skabelonen og hvor langt
 * interviewet er. Emnernes status og antal svar kommer fra interviewet, når
 * det bygges; indtil da er alle emner `todo`.
 */
export const BookStorySchema = z.object({
  topics: z.array(z.object({ key: z.string(), title: z.string(), status: TopicStatusSchema })),
  answerCount: z.number().int().min(0),
});
export type BookStory = z.infer<typeof BookStorySchema>;
