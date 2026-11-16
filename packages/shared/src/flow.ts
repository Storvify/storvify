import { z } from 'zod';
import { BookTemplateIdSchema, type BookTemplateId } from './template';

/**
 * Bogens flow: hvilke synlige trin en bog har, hvad de vejer, og hvis tur det
 * er. Den eneste kilde til de regler, så api, app og senere mobil er enige
 * (docs/BOOK_FLOWS.md).
 */

/**
 * Hvordan materialet til bogen samles: guidet (interview med faste emner)
 * eller frit (minder, når man vil). Brugeren vælger det ikke; det følger af
 * bogtypen.
 */
export const StoryMethodSchema = z.enum(['guided', 'free']);
export type StoryMethod = z.infer<typeof StoryMethodSchema>;

const TEMPLATE_METHODS: Record<BookTemplateId, StoryMethod> = {
  'one-chapter': 'guided',
  'life-story': 'guided',
  legacy: 'guided',
  free: 'free',
};

/** Bogtypens metode. books.template er tekst, så en ukendt type er guidet. */
export function storyMethod(templateId: string): StoryMethod {
  const id = BookTemplateIdSchema.safeParse(templateId);
  return id.success ? TEMPLATE_METHODS[id.data] : 'guided';
}

// Alle synlige trin i rækkefølge. Kun opsætning og interview er bygget; resten
// er planen i docs/STORY_FLOW.md og vises som det, der venter.
export const BookStageSchema = z.enum([
  'setup',
  'interview',
  'memories',
  'facts',
  'outline',
  // Betalingsmuren: kapitel 1 skrives før købet, resten efter (docs/DOMAIN.md).
  'sample',
  'writing',
  'review',
  // Hele bogen læses op, når teksten er godkendt (docs/BOOK_PIPELINE.md, "Oplæsning").
  'voicing',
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
  interview: { weight: 45, actor: 'user', methods: ['guided'] },
  memories: { weight: 45, actor: 'user', methods: ['free'] },
  facts: { weight: 5, actor: 'user' },
  outline: { weight: 5, actor: 'user' },
  // Kapitel 1 skrives (vores tur). Så læser brugeren det, hører smagsprøven,
  // vælger stemme (evt. sin egen) og køber bogen.
  sample: { weight: 10, actor: 'user' },
  // Resten af kapitlerne skrives efter købet.
  writing: { weight: 15, actor: 'storvify' },
  review: { weight: 10, actor: 'user' },
  // Hele bogen læses op efter godkendelsen. Vores tur.
  voicing: { weight: 5, actor: 'storvify' },
  ready: { weight: 0, actor: 'user' },
};

/** Bogens trin i rækkefølge. */
export function resolveFlow(book: { method: StoryMethod }): BookStage[] {
  return BOOK_STAGES.filter((stage) => STAGES[stage].methods?.includes(book.method) ?? true);
}
