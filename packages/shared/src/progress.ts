import { z } from 'zod';
import {
  BookActorSchema,
  resolveFlow,
  SentBookStageSchema,
  STAGES,
  type StoryMethod,
} from './flow';
import { FREE_TALK_MINIMUM_MINUTES } from './memories';
import { SETUP_STEPS, type SetupStep } from './setup';

/**
 * Hvor langt en bog er, som brugeren oplever det. Udregnes i api'en og sendes
 * med hver bog, så web og mobil viser det samme. Trinene og vægtene står i
 * flow.ts, modellen i docs/STORY_FLOW.md.
 */
export const BookProgressSchema = z.object({
  stage: SentBookStageSchema,
  percent: z.number().int().min(0).max(100),
  actor: BookActorSchema,
});
export type BookProgress = z.infer<typeof BookProgressSchema>;

// Efter opsætningen kommer interviewet eller minderne. Interviewet måles ikke
// endnu, så der er opsætningens vægt loftet. Minderne måles i fortalte
// minutter op til minimum, så procenten følger taletiden og stopper ved
// trinnets vægt. Minder slettes ikke, så den går ikke baglæns.
export function bookProgress(book: {
  method: StoryMethod;
  setupStep: SetupStep | null;
  // Fortalte minutter i Fortæl frit (memoryMinutes i memories.ts).
  memoryMinutes?: number;
}): BookProgress {
  const flow = resolveFlow(book);
  const total = flow.reduce((sum, stage) => sum + STAGES[stage].weight, 0);
  const percent = (weight: number) => Math.round((100 * weight) / total);
  if (book.setupStep === null) {
    const next = flow[flow.indexOf('setup') + 1]!;
    const told =
      next === 'memories' ? Math.min(1, (book.memoryMinutes ?? 0) / FREE_TALK_MINIMUM_MINUTES) : 0;
    return {
      stage: next,
      percent: percent(STAGES.setup.weight + STAGES[next].weight * told),
      actor: STAGES[next].actor,
    };
  }
  return {
    stage: 'setup',
    percent: percent(
      (STAGES.setup.weight * SETUP_STEPS.indexOf(book.setupStep)) / SETUP_STEPS.length,
    ),
    actor: STAGES.setup.actor,
  };
}
