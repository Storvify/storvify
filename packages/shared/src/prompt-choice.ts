/**
 * Valget mellem flere formuleringer af en ledetråd (docs/BOOK_PIPELINE.md).
 * Hver bog får én formulering, og de fortalte minutter under emnet viser,
 * hvilken der virker bedst for en livsfase.
 */

/**
 * Pladsen i book_prompt_choices for emnets hovedspørgsmål nummer q (0 er det
 * første): det første har 0, og det andet og tredje -1 og -2, så ledetrådene
 * beholder 1 og frem.
 */
export const promptSlot = (q: number) => (q === 0 ? 0 : -q);

/** Så mange bøger skal have fået en formulering, før den bliver bedømt. */
export const PROMPT_MIN_SHOWN = 5;

/** Så ofte vælges en anden end den bedste, så de andre bliver ved med at blive prøvet. */
export const PROMPT_EXPLORE_RATE = 0.2;

/** Et emne uden svar tæller som 0 minutter, når valget er så mange dage gammelt. */
export const PROMPT_UNANSWERED_DAYS = 7;

/** Hvor mange bøger der har fået formuleringen, og hvor meget de fortalte i alt. */
export interface PromptStats {
  shown: number;
  minutes: number;
}

/**
 * Vælger en formulering. En, der er vist for få gange, går forrest. Ellers
 * vælges den med flest minutter pr. bog, og en gang imellem en af de andre.
 */
export function choosePrompt<T extends { key: string }>(
  options: T[],
  stats: Map<string, PromptStats>,
  random: () => number = Math.random,
): T {
  const pick = (from: T[]) => from[Math.floor(random() * from.length)]!;
  const untested = options.filter((o) => (stats.get(o.key)?.shown ?? 0) < PROMPT_MIN_SHOWN);
  if (untested.length > 0) return pick(untested);
  const average = (o: T) => stats.get(o.key)!.minutes / stats.get(o.key)!.shown;
  const best = options.reduce((a, b) => (average(b) > average(a) ? b : a));
  const others = options.filter((o) => o !== best);
  return others.length > 0 && random() < PROMPT_EXPLORE_RATE ? pick(others) : best;
}
