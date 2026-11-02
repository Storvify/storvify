import { z } from 'zod';
import { SETUP_STEPS, type SetupStep } from './setup';

/**
 * Hvor langt en bog er, som brugeren oplever det. Udregnes i api'en og sendes
 * med hver bog, så web og mobil viser det samme. Modellen og de planlagte
 * trin står i docs/STORY_FLOW.md.
 */
export const BookStageSchema = z.enum(['setup']);
export type BookStage = z.infer<typeof BookStageSchema>;

/** Hvis tur det er: brugeren skal gøre noget, eller Storvify arbejder. */
export const BookActorSchema = z.enum(['user', 'storvify']);
export type BookActor = z.infer<typeof BookActorSchema>;

export const BookProgressSchema = z.object({
  stage: BookStageSchema,
  percent: z.number().int().min(0).max(100),
  actor: BookActorSchema,
});
export type BookProgress = z.infer<typeof BookProgressSchema>;

// Opsætningen vejer 5 % af hele bogen. Den er det eneste trin, der findes
// endnu, så 5 % er loftet, indtil de næste trin får deres vægt.
const SETUP_WEIGHT = 5;

export function bookProgress(book: { setupStep: SetupStep | null }): BookProgress {
  const done = book.setupStep === null ? SETUP_STEPS.length : SETUP_STEPS.indexOf(book.setupStep);
  return {
    stage: 'setup',
    percent: Math.round((SETUP_WEIGHT * done) / SETUP_STEPS.length),
    actor: 'user',
  };
}
