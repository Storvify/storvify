import { z } from 'zod';

/** BullMQ-køer delt mellem api (producer) og worker (consumer). */
export const QUEUES = {
  writing: 'writing',
  audio: 'audio',
} as const;
export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export const WriteChapterJobSchema = z.object({
  bookId: z.uuid(),
  chapterKey: z.string(),
});
export type WriteChapterJob = z.infer<typeof WriteChapterJobSchema>;

export const GenerateAudioJobSchema = z.object({
  bookId: z.uuid(),
});
export type GenerateAudioJob = z.infer<typeof GenerateAudioJobSchema>;
