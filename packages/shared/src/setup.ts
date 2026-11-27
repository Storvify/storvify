import { z } from 'zod';
import { BookTemplateIdSchema } from './template';

/**
 * Trinene i opsætningen af en ny bog, i rækkefølge (docs/STORY_FLOW.md):
 * bogtypen og, for bogtyper med et emnekatalog, emnerne. Hvilke trin en bog
 * har, afgør api'en ud fra skabelonen. Trin i fremskridt hører til
 * interviewet.
 */
export const SetupStepSchema = z.enum(['type', 'topics']);
export type SetupStep = z.infer<typeof SetupStepSchema>;

export const SETUP_STEPS = SetupStepSchema.options;

/**
 * Svarene fra hvert trin. De gemmes i book_setup_steps og gives til AI'en,
 * når bogen skrives. Et nyt trin får sit eget skema her.
 */
/**
 * Hvordan emnerne er valgt: `suggested` er "Hjælp mig på vej" (ud fra alder),
 * `custom` er "Jeg vælger selv". Ingen af dem bruger AI.
 */
export const TopicModeSchema = z.enum(['suggested', 'custom']);
export type TopicMode = z.infer<typeof TopicModeSchema>;

/** Emnernes nøgler. Hvilke der findes, og hvor mange der må vælges, afgør skabelonen. */
export const TopicKeysSchema = z.array(z.string().min(1).max(40)).min(1).max(30);

/**
 * Emnet for en periode, brugeren selv finder på, i en bogtype, hvor man
 * vælger én periode (Ét kapitel af livet fra version 3). Navnet står i
 * `ownTitle` i emnetrinnets svar.
 */
export const OWN_PERIOD = 'own';

/** Navnet på en periode, brugeren selv finder på. */
export const OwnTitleSchema = z.string().trim().min(1).max(60);

export const SetupAnswersSchema = {
  type: z.object({ templateId: BookTemplateIdSchema }),
  topics: z.object({
    mode: TopicModeSchema,
    topics: TopicKeysSchema,
    // Kun når perioden er brugerens egen (OWN_PERIOD).
    ownTitle: OwnTitleSchema.optional(),
  }),
} satisfies Record<SetupStep, z.ZodType>;

export type SetupAnswers = { [S in SetupStep]: z.infer<(typeof SetupAnswersSchema)[S]> };

/** Gemmer svarene fra ét trin og markerer det som klaret. */
export const SaveSetupStepSchema = z.discriminatedUnion('step', [
  z.object({ step: z.literal('type'), answers: SetupAnswersSchema.type }),
  z.object({ step: z.literal('topics'), answers: SetupAnswersSchema.topics }),
]);
export type SaveSetupStep = z.infer<typeof SaveSetupStepSchema>;

/** Det gemte for en bog: svar pr. klaret trin. */
export const BookSetupSchema = z.object({
  type: SetupAnswersSchema.type.optional(),
  topics: SetupAnswersSchema.topics.optional(),
});
export type BookSetup = z.infer<typeof BookSetupSchema>;

/** Første af bogens trin, der ikke er klaret, eller null når opsætningen er færdig. */
export function nextSetupStep(
  steps: readonly SetupStep[],
  completed: readonly SetupStep[],
): SetupStep | null {
  return steps.find((step) => !completed.includes(step)) ?? null;
}
