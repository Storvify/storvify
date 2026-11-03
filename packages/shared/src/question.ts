import { z } from 'zod';
import { LocaleSchema } from './locale';

// Spørgsmålsbanken (docs/BOOK_PIPELINE.md). Første version kom fra Notion-siden
// "Spørgsmål og interview"; nu er databasen og admin stedet, man retter den.

/** Livsområdet, et spørgsmål hører til. */
export const QuestionCategorySchema = z.enum([
  'opener',
  'childhood',
  'youth',
  'work',
  'love',
  'family',
  'home',
  'hard_times',
  'memorial',
  'letter',
  'bedtime',
  'closing',
]);
export type QuestionCategory = z.infer<typeof QuestionCategorySchema>;

/** Hvad spørgsmålet skal få frem. Skabelonerne har en fordeling af typer. */
export const QuestionTypeSchema = z.enum([
  'core',
  'scene',
  'everyday',
  'person',
  'episode',
  'senses',
  'turning_point',
  'object',
  'meaning',
  'greeting',
]);
export type QuestionType = z.infer<typeof QuestionTypeSchema>;

/** Hvem fortællingen handler om: fortælleren selv, en anden eller begge. */
export const NarratorSchema = z.enum(['self', 'other', 'both']);
export type Narrator = z.infer<typeof NarratorSchema>;

/** Variabler, interviewet udfylder, fx "Hvad sagde {navn} altid?". */
export const QUESTION_VARIABLES = ['navn', 'sted', 'modtager', 'år'] as const;
export type QuestionVariable = (typeof QUESTION_VARIABLES)[number];

/** Variablerne i en tekst, i den rækkefølge de står, uden dubletter. */
export function questionVariables(text: string): string[] {
  return [...new Set([...text.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1]!))];
}

const QuestionTextSchema = z
  .string()
  .trim()
  .min(3)
  .max(300)
  .refine(
    (text) =>
      questionVariables(text).every((name) =>
        (QUESTION_VARIABLES as readonly string[]).includes(name),
      ),
    { message: 'unknown_variable' },
  );

export const QuestionSchema = z.object({
  id: z.uuid(),
  text: z.string(),
  locale: LocaleSchema,
  category: QuestionCategorySchema,
  type: QuestionTypeSchema,
  narrator: NarratorSchema,
  // Arkiverede spørgsmål stilles ikke, men bevares, fordi interviews peger på dem.
  archivedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Question = z.infer<typeof QuestionSchema>;

export const CreateQuestionSchema = z.object({
  text: QuestionTextSchema,
  // Uden sprog bliver det dansk (databasens standard).
  locale: LocaleSchema.optional(),
  category: QuestionCategorySchema,
  type: QuestionTypeSchema,
  narrator: NarratorSchema,
});
export type CreateQuestion = z.infer<typeof CreateQuestionSchema>;

export const UpdateQuestionSchema = CreateQuestionSchema.partial().extend({
  archived: z.boolean().optional(),
});
export type UpdateQuestion = z.infer<typeof UpdateQuestionSchema>;

/** Generiske opfølgninger på opfølgningsstigen, trin 1 (konkret) til 5 (mening). */
export const FollowUpSchema = z.object({
  id: z.uuid(),
  text: z.string(),
  locale: LocaleSchema,
  step: z.number().int().min(1).max(5),
});
export type FollowUp = z.infer<typeof FollowUpSchema>;

export const QuestionBankSchema = z.object({
  questions: z.array(QuestionSchema),
  followUps: z.array(FollowUpSchema),
});
export type QuestionBank = z.infer<typeof QuestionBankSchema>;
