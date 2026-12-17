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

/**
 * Måden, et emne fortælles på, i en bogtype med begge emnekataloger ("Hele
 * mit liv" fra version 4, docs/STORY_FLOW.md, "To måder at fortælle på"):
 * `broad` er tre brede spørgsmål pr. emne, `open` er ét åbent spørgsmål, man
 * fortæller frit til.
 */
export const TopicShapeSchema = z.enum(['broad', 'open']);
export type TopicShape = z.infer<typeof TopicShapeSchema>;

/** Måden i en ny bog, og i en bog, der aldrig har skiftet. */
export const DEFAULT_TOPIC_SHAPE: TopicShape = 'broad';

/**
 * Det, api'en gemmer om måden sammen med emnetrinnets svar. `shape` er bogens
 * måde: den gælder emner uden svar. `topicShapes` er de emner, der havde svar
 * ved et skift: de beholder den måde, de blev fortalt på, fordi et svar er
 * gemt med spørgsmålets nummer og ikke med selve spørgsmålet. Klienten sender
 * dem aldrig; kun skiftet sætter dem (SetTopicShapeSchema).
 */
export interface StoredTopicShapes {
  shape?: TopicShape;
  topicShapes?: Record<string, TopicShape>;
}

/** Måden, et emne fortælles på: emnets egen lås, ellers bogens. */
export function topicShape(stored: StoredTopicShapes | undefined, key: string): TopicShape {
  return stored?.topicShapes?.[key] ?? stored?.shape ?? DEFAULT_TOPIC_SHAPE;
}

/**
 * Bogen skifter måde. Emnerne med svar (`answered`) låses til den måde, de
 * har nu; alle andre følger den nye.
 */
export function switchTopicShape(
  stored: StoredTopicShapes | undefined,
  shape: TopicShape,
  answered: Iterable<string>,
): Required<StoredTopicShapes> {
  return {
    shape,
    topicShapes: Object.fromEntries([...answered].map((key) => [key, topicShape(stored, key)])),
  };
}

/**
 * Nøglerne i den rækkefølge, de står i `order`. Nøgler, der ikke er med i
 * `order` (fx et emne, der lige er valgt til), kommer bagerst.
 */
export function inBookOrder(keys: readonly string[], order: readonly string[]): string[] {
  const placed = order.filter((key) => keys.includes(key));
  return [...placed, ...keys.filter((key) => !placed.includes(key))];
}

/** Længste navn på en periode, brugeren selv finder på. */
export const OWN_TITLE_MAX = 60;

/** Navnet på en periode, brugeren selv finder på. */
export const OwnTitleSchema = z.string().trim().min(1).max(OWN_TITLE_MAX);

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

/** Emnetrinnets svar, som de er gemt: med måden, emnerne fortælles på. */
export type StoredTopics = SetupAnswers['topics'] & StoredTopicShapes;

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
