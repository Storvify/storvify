import { z } from 'zod';
import { SampleVoiceSchema } from './sample';

/** BullMQ-køer delt mellem api (producer) og worker (consumer). */
export const QUEUES = {
  writing: 'writing',
  audio: 'audio',
  // Tale til tekst for interviewets lydsvar (docs/BOOK_PIPELINE.md, fase 1).
  transcription: 'transcription',
  // Story bible: fakta fra svarene (docs/BOOK_PIPELINE.md, fase 2).
  facts: 'facts',
  // Disposition: forslag til bogens opbygning (docs/BOOK_PIPELINE.md, fase 3).
  outline: 'outline',
  // Faste oprydningsjob, fx sletning af rå lyd (docs/DOMAIN.md).
  retention: 'retention',
  // Gavebeviser, der skal sendes til modtageren på den valgte dato (docs/DOMAIN.md, "Gavekort").
  gifts: 'gifts',
  // Ønsker om ændringer i et kapitel under gennemlæsningen (#17).
  chapterRequests: 'chapter-requests',
} as const;
export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

// Hele bogen i ét job: kapitlerne skrives efter hinanden (docs/BOOK_PIPELINE.md).
export const WriteBookJobSchema = z.object({
  bookId: z.uuid(),
});
export type WriteBookJob = z.infer<typeof WriteBookJobSchema>;

// Smagsprøvens teaser med én stemme (docs/BOOK_PIPELINE.md, "Oplæsning").
export const TeaserAudioJobSchema = z.object({
  bookId: z.uuid(),
  voice: SampleVoiceSchema,
});
export type TeaserAudioJob = z.infer<typeof TeaserAudioJobSchema>;

export const TranscribeAnswerJobSchema = z.object({
  messageId: z.uuid(),
});
export type TranscribeAnswerJob = z.infer<typeof TranscribeAnswerJobSchema>;

export const ExtractFactsJobSchema = z.object({
  bookId: z.uuid(),
});
export type ExtractFactsJob = z.infer<typeof ExtractFactsJobSchema>;

export const DraftOutlineJobSchema = z.object({
  bookId: z.uuid(),
});
export type DraftOutlineJob = z.infer<typeof DraftOutlineJobSchema>;

export const ChapterRequestJobSchema = z.object({
  requestId: z.uuid(),
});
export type ChapterRequestJob = z.infer<typeof ChapterRequestJobSchema>;
