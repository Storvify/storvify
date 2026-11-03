import { z } from 'zod';
import { SETUP_STEPS, type SetupStep } from './setup';

/**
 * Hvor langt en bog er, som brugeren oplever det. Udregnes i api'en og sendes
 * med hver bog, så web og mobil viser det samme. Modellen og de planlagte
 * trin står i docs/STORY_FLOW.md.
 */
// Bogens synlige trin i rækkefølge. Kun opsætning og interview er bygget; resten
// er planen i docs/STORY_FLOW.md og vises som det, der venter.
export const BookStageSchema = z.enum([
  'setup',
  'interview',
  'facts',
  'outline',
  'writing',
  'review',
  'voice',
  'ready',
]);
export type BookStage = z.infer<typeof BookStageSchema>;

export const BOOK_STAGES = BookStageSchema.options;

/** Hvis tur det er: brugeren skal gøre noget, eller Storvify arbejder. */
export const BookActorSchema = z.enum(['user', 'storvify']);
export type BookActor = z.infer<typeof BookActorSchema>;

export const BookProgressSchema = z.object({
  stage: BookStageSchema,
  percent: z.number().int().min(0).max(100),
  actor: BookActorSchema,
});
export type BookProgress = z.infer<typeof BookProgressSchema>;

// Opsætningen vejer 5 % af hele bogen. Efter den kommer interviewet, men det
// måles ikke endnu, så 5 % er loftet, indtil interviewet får sin vægt.
const SETUP_WEIGHT = 5;

export function bookProgress(book: { setupStep: SetupStep | null }): BookProgress {
  if (book.setupStep === null) return { stage: 'interview', percent: SETUP_WEIGHT, actor: 'user' };
  return {
    stage: 'setup',
    percent: Math.round((SETUP_WEIGHT * SETUP_STEPS.indexOf(book.setupStep)) / SETUP_STEPS.length),
    actor: 'user',
  };
}
