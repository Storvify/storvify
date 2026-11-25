import { z } from 'zod';
import { TOPIC_QUESTIONS } from './follow-ups';
import { LocaleSchema, type Locale } from './locale';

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

/**
 * Kategorier til bogtyper, der kommer senere (kærlighedshistorie, mindebog,
 * godnathistorie). De står i skemaet, så spørgsmålene kan lægges ind igen, men
 * banken har ingen spørgsmål i dem nu, og admin viser dem som "kommer senere".
 */
export const LATER_QUESTION_CATEGORIES: readonly QuestionCategory[] = [
  'memorial',
  'bedtime',
];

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

/**
 * En oversættelse af et spørgsmål. Den danske tekst på spørgsmålet er kilden;
 * DeepL laver et udkast (`machine`), og et menneske kan læse det igennem
 * (`reviewed`). `stale` betyder, at kilden er rettet efter oversættelsen.
 */
export const TranslationStatusSchema = z.enum(['machine', 'reviewed']);
export type TranslationStatus = z.infer<typeof TranslationStatusSchema>;

export const TranslationSchema = z.object({
  locale: LocaleSchema,
  text: z.string(),
  status: TranslationStatusSchema,
  stale: z.boolean(),
});
export type Translation = z.infer<typeof TranslationSchema>;

/** Sprogene en tekst på `locale` skal oversættes til: alle de andre. */
export function translationLocales(locale: Locale): Locale[] {
  return LocaleSchema.options.filter((other) => other !== locale);
}

/** Om en oversættelse har præcis de samme variabler som kilden. */
export function sameVariables(source: string, translation: string): boolean {
  const a = questionVariables(source).sort();
  const b = questionVariables(translation).sort();
  return a.length === b.length && a.every((name, i) => name === b[i]);
}

export const QuestionSchema = z.object({
  id: z.uuid(),
  text: z.string(),
  locale: LocaleSchema,
  category: QuestionCategorySchema,
  type: QuestionTypeSchema,
  narrator: NarratorSchema,
  // Emnet og hovedspørgsmålet (0 er det første), spørgsmålet er reserve til.
  // Null, når det ikke er koblet.
  topicKey: z.string().nullable(),
  topicQuestion: z.number().int().nullable(),
  // Arkiverede spørgsmål stilles ikke, men bevares, fordi interviews peger på dem.
  archivedAt: z.iso.datetime().nullable(),
  translations: z.array(TranslationSchema),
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
  // Reserve til et hovedspørgsmål i kataloget. Begge eller ingen; null fjerner koblingen.
  topicKey: z.string().min(1).max(50).nullable().optional(),
  topicQuestion: z.number().int().min(0).max(TOPIC_QUESTIONS - 1).nullable().optional(),
});
export type CreateQuestion = z.infer<typeof CreateQuestionSchema>;

export const UpdateQuestionSchema = CreateQuestionSchema.partial().extend({
  archived: z.boolean().optional(),
});
export type UpdateQuestion = z.infer<typeof UpdateQuestionSchema>;

/** En rettet oversættelse; den gemmes som gennemlæst. */
export const UpdateTranslationSchema = z.object({ text: QuestionTextSchema });
export type UpdateTranslation = z.infer<typeof UpdateTranslationSchema>;

/** DeepL-forbruget, så admin kan se, hvor meget der er tilbage. */
export const TranslationUsageSchema = z.object({
  characterCount: z.number().int(),
  characterLimit: z.number().int(),
});
export type TranslationUsage = z.infer<typeof TranslationUsageSchema>;

/** Hvor mange tekster en samlet oversættelse nåede, og hvor mange der fejlede. */
export const TranslateMissingResultSchema = z.object({
  translated: z.number().int(),
  failed: z.number().int(),
});
export type TranslateMissingResult = z.infer<typeof TranslateMissingResultSchema>;

/** Generiske opfølgninger på opfølgningsstigen, trin 1 (konkret) til 5 (mening). */
export const FollowUpSchema = z.object({
  id: z.uuid(),
  text: z.string(),
  locale: LocaleSchema,
  step: z.number().int().min(1).max(5),
  translations: z.array(TranslationSchema),
});
export type FollowUp = z.infer<typeof FollowUpSchema>;

export const QuestionBankSchema = z.object({
  questions: z.array(QuestionSchema),
  followUps: z.array(FollowUpSchema),
  // Emnekatalogets emner med hovedspørgsmålene (den første formulering, på
  // dansk), så admin kan koble et spørgsmål som reserve. Default, så en ny
  // admin tåler en ældre api.
  topics: z
    .array(z.object({ key: z.string(), title: z.string(), questions: z.array(z.string()) }))
    .default([]),
});
export type QuestionBank = z.infer<typeof QuestionBankSchema>;
