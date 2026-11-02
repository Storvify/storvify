import { z } from 'zod';

/** Trinene i opsætningen af en ny bog, i rækkefølge (docs/STORY_FLOW.md). */
export const SetupStepSchema = z.enum(['type', 'voice']);
export type SetupStep = z.infer<typeof SetupStepSchema>;

export const SETUP_STEPS = SetupStepSchema.options;

/** Trinnet efter `step`, eller null når opsætningen er færdig. */
export function nextSetupStep(step: SetupStep): SetupStep | null {
  return SETUP_STEPS[SETUP_STEPS.indexOf(step) + 1] ?? null;
}
