import { z } from 'zod';
import { BookTemplateIdSchema } from './template';

/**
 * Trinene i opsætningen af en ny bog, i rækkefølge (docs/STORY_FLOW.md). Nu kun
 * bogtypen; trin i fremskridt hører til interviewet.
 */
export const SetupStepSchema = z.enum(['type']);
export type SetupStep = z.infer<typeof SetupStepSchema>;

export const SETUP_STEPS = SetupStepSchema.options;

/**
 * Svarene fra hvert trin. De gemmes i book_setup_steps og gives til AI'en,
 * når bogen skrives. Et nyt trin får sit eget skema her.
 */
export const SetupAnswersSchema = {
  type: z.object({ templateId: BookTemplateIdSchema }),
} satisfies Record<SetupStep, z.ZodType>;

export type SetupAnswers = { [S in SetupStep]: z.infer<(typeof SetupAnswersSchema)[S]> };

/** Gemmer svarene fra ét trin og markerer det som klaret. */
export const SaveSetupStepSchema = z.discriminatedUnion('step', [
  z.object({ step: z.literal('type'), answers: SetupAnswersSchema.type }),
]);
export type SaveSetupStep = z.infer<typeof SaveSetupStepSchema>;

/** Det gemte for en bog: svar pr. klaret trin. */
export const BookSetupSchema = z.object({
  type: SetupAnswersSchema.type.optional(),
});
export type BookSetup = z.infer<typeof BookSetupSchema>;

/** Første trin, der ikke er klaret, eller null når opsætningen er færdig. */
export function nextSetupStep(completed: readonly SetupStep[]): SetupStep | null {
  return SETUP_STEPS.find((step) => !completed.includes(step)) ?? null;
}
