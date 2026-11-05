import { z } from 'zod';

/**
 * Bogens flow: hvilke synlige trin en bog har, hvad de vejer, og hvis tur det
 * er. Den eneste kilde til de regler, så api, app og senere mobil er enige
 * (docs/BOOK_FLOWS.md).
 */

/** Hvordan materialet til bogen samles. Fortæl frit kommer i skridt 4. */
export const StoryMethodSchema = z.enum(['interview']);
export type StoryMethod = z.infer<typeof StoryMethodSchema>;

// Alle synlige trin i rækkefølge. Kun opsætning og interview er bygget; resten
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

/**
 * Et trin, som api'en sender. En app, der er ældre end api'en, kender måske
 * ikke et nyt trin. Så bliver det 'unknown' i stedet for at fejle, og appen
 * beder om en opdatering. App Store-builds lever i måneder.
 */
export const SentBookStageSchema = z
  .union([BookStageSchema, z.literal('unknown')])
  .catch('unknown');
export type SentBookStage = z.infer<typeof SentBookStageSchema>;

/** Hvis tur det er: brugeren skal gøre noget, eller Storvify arbejder. */
export const BookActorSchema = z.enum(['user', 'storvify']);
export type BookActor = z.infer<typeof BookActorSchema>;

interface StageDefinition {
  // Andel af hele bogen. Procenten udregnes ud fra vægtene i bogens flow.
  weight: number;
  actor: BookActor;
  // De metoder, trinnet hører til. Udeladt: alle.
  methods?: readonly StoryMethod[];
}

// Vægtene er det første bud fra planen i docs/STORY_FLOW.md.
export const STAGES: Record<BookStage, StageDefinition> = {
  setup: { weight: 5, actor: 'user' },
  interview: { weight: 45, actor: 'user', methods: ['interview'] },
  facts: { weight: 5, actor: 'user' },
  outline: { weight: 5, actor: 'user' },
  writing: { weight: 15, actor: 'storvify' },
  review: { weight: 15, actor: 'user' },
  // Begge: brugeren giver samtykke, vi indtaler. Afklares, når trinnet bygges.
  voice: { weight: 10, actor: 'user' },
  ready: { weight: 0, actor: 'user' },
};

/** Bogens trin i rækkefølge. */
export function resolveFlow(book: { method: StoryMethod }): BookStage[] {
  return BOOK_STAGES.filter((stage) => STAGES[stage].methods?.includes(book.method) ?? true);
}
