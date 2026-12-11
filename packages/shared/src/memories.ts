import { z } from 'zod';
import { storyMethod } from './flow';
import { AnswerKindSchema } from './interview';
import { bookPages, MAX_EXTRA_PAGES } from './pricing';

/**
 * Fortæl frit (docs/STORY_FLOW.md): brugeren indtaler minder, når det
 * passer, og bogen kan skrives, når der er fortalt nok.
 */

/**
 * Så meget skal der fortælles pr. side i bogen. Regnestykket bag alle
 * minimum: en bog på 10 sider kræver 45 minutter (docs/DOMAIN.md, "Sider og
 * pris"). Et første bud, indtil rigtige bøger viser noget andet.
 */
export const MINUTES_PER_PAGE = 4.5;

/**
 * Så meget skal der fortælles til en hel bog af den type: sidetallet, bogen
 * skrives til (bookPages), gange MINUTES_PER_PAGE.
 */
export function bookMinutes(templateId: string, extraPages = 0): number {
  return bookPages(templateId, extraPages) * MINUTES_PER_PAGE;
}

/** Så meget skal der fortælles i Fortæl frit, før der er nok til en bog uden ekstra sider. */
export const FREE_TALK_MINIMUM_MINUTES = bookMinutes('free');

/**
 * Så meget bør der fortælles under ét emne i et interview, før emnet har nok
 * til bogen: bogens minutter delt ligeligt på emnerne. Få emner kræver mere
 * under hvert, mange emner mindre. Vejledende for det enkelte emne.
 */
export function topicEnoughMinutes(templateId: string, topicCount: number, extraPages = 0): number {
  return bookMinutes(templateId, extraPages) / Math.max(1, topicCount);
}

/**
 * Den længde, materialet kan bære, og som købsboksen anbefaler: det største
 * sidetal i trin på 5, hvor bogen er helt fuld (bookFill), mindst bogtypens og
 * højst MAX_EXTRA_PAGES mere. Hvert emne tæller højst med sit mål ved det
 * sidetal, så flere sider kræver mere om alle emner, og ekstra minutter om ét
 * emne giver ikke flere sider. Fortæl frit er ét emne med alle minderne.
 */
export function recommendedPages(templateId: string, topicMinutes: number[]): number {
  const min = bookPages(templateId);
  let extra = 0;
  while (
    extra + PAGE_STEP <= MAX_EXTRA_PAGES &&
    bookFill(templateId, topicMinutes, extra + PAGE_STEP) >= 1
  ) {
    extra += PAGE_STEP;
  }
  return min + extra;
}

/** Længden vælges i trin på 5 sider, det mindste trin i PAGE_STEPS. */
export const PAGE_STEP = 5;

/**
 * En længde, brugeren kan vælge ved købet: fra bogtypens sidetal op til det
 * anbefalede i trin på PAGE_STEP.
 */
export function isPageChoice(templateId: string, topicMinutes: number[], pages: number): boolean {
  const min = bookPages(templateId);
  return pages >= min && pages <= recommendedPages(templateId, topicMinutes) && (pages - min) % PAGE_STEP === 0;
}

/** Tale er ca. 130 ord i minuttet. */
export const WORDS_PER_MINUTE = 130;

/**
 * Hvor mange minutter et minde tæller. Ordene i teksten tæller, så pauser og
 * stilhed ikke gør det. Er lyden ikke transskriberet endnu, tæller længden.
 */
export function memoryMinutes(memory: { content: string | null; durationMs: number | null }) {
  if (memory.content !== null) {
    const words = memory.content.split(/\s+/).filter(Boolean).length;
    return words / WORDS_PER_MINUTE;
  }
  return (memory.durationMs ?? 0) / 60_000;
}

/**
 * Taletempoet, en optagelse mindst skal holde for at tælle med hele sin
 * længde mod et emnes minimum (followUpMinutes). Det er under halvdelen af
 * WORDS_PER_MINUTE, så langsom tale med pauser tæller fuldt, mens en optagelse
 * af stilhed ikke gør. Besluttet 2. dec. 2026.
 */
export const MINIMUM_WORDS_PER_MINUTE = 60;

/**
 * Minutterne under et emne mod dets minimum (followUpMinutes): et lydsvar
 * tæller med sin længde, men højst så meget, som ordene rækker til ved
 * MINIMUM_WORDS_PER_MINUTE. Ringen om "Færdig" tæller optagelsens sekunder,
 * så den går ikke tilbage, når et svar er transskriberet, medmindre der
 * næsten ikke blev sagt noget. Er lyden ikke transskriberet, tæller længden.
 * Et skrevet svar tæller som et minde.
 */
export function minimumMinutes(answers: { text: string | null; durationMs: number | null }[]) {
  return answers.reduce((sum, answer) => {
    if (!answer.durationMs) return sum + memoryMinutes({ content: answer.text, durationMs: answer.durationMs });
    const recorded = answer.durationMs / 60_000;
    if (answer.text === null) return sum + recorded;
    const words = answer.text.split(/\s+/).filter(Boolean).length;
    return sum + Math.min(recorded, words / MINIMUM_WORDS_PER_MINUTE);
  }, 0);
}

/** Minutterne under et emne: summen af svarene, talt som minder. */
export function topicMinutes(answers: { text: string | null; durationMs: number | null }[]) {
  return answers.reduce(
    (sum, answer) => sum + memoryMinutes({ content: answer.text, durationMs: answer.durationMs }),
    0,
  );
}

/**
 * Så stor en del af en fuld bog skal være fortalt, før den kan samles. En fuld
 * bog har topicEnoughMinutes under hvert emne. Man kan altid fortælle mere.
 */
export const BOOK_ENOUGH_SHARE = 0.7;

/**
 * Hvor fuld en guidet bog er, fra 0 til 1: de fortalte minutter mod en fuld
 * bog. Hvert emne tæller højst op til topicEnoughMinutes, så ét langt emne
 * ikke dækker over, at de andre mangler.
 */
export function bookFill(templateId: string, topicMinutes: number[], extraPages = 0): number {
  if (topicMinutes.length === 0) return 0;
  const goal = topicEnoughMinutes(templateId, topicMinutes.length, extraPages);
  const told = topicMinutes.reduce((sum, m) => sum + Math.min(m, goal), 0);
  return told / (topicMinutes.length * goal);
}

/**
 * Nok til en guidet bog: alle emner har et svar, og bogen er mindst
 * BOOK_ENOUGH_SHARE fuld. Api'en tjekker det samme, før fakta kan startes.
 */
export function enoughForBook(
  templateId: string,
  topics: { told: boolean; minutes: number }[],
  extraPages = 0,
): boolean {
  return (
    topics.length > 0 &&
    topics.every((topic) => topic.told) &&
    bookFill(templateId, topics.map((topic) => topic.minutes), extraPages) >= BOOK_ENOUGH_SHARE
  );
}

/**
 * Omtrent så mange minutter skal man fortælle til bogen, som det vises ved
 * valget af bogtype: det, der skal til, før den kan samles (minimum i Fortæl
 * frit og BOOK_ENOUGH_SHARE af en fuld bog i en guidet bog, enoughForBook),
 * rundet op til nærmeste 10, så tallet aldrig lover for lidt.
 */
export function talkMinutes(templateId: string): number {
  const full = bookMinutes(templateId);
  const minutes = storyMethod(templateId) === 'free' ? full : full * BOOK_ENOUGH_SHARE;
  return Math.ceil(minutes / 10) * 10;
}

export const MemorySchema = z.object({
  id: z.uuid(),
  kind: AnswerKindSchema,
  minutes: z.number().min(0),
  createdAt: z.iso.datetime(),
  // Vi kunne ikke læse mindet som en fortælling, da bogen skulle gøres klar
  // (unclearAnswers i facts.ts). Default, så en ny app tåler en ældre api.
  unclear: z.boolean().default(false),
});
export type Memory = z.infer<typeof MemorySchema>;

export const BookMemoriesSchema = z.object({
  memories: z.array(MemorySchema),
  minutes: z.number().min(0),
  minimumMinutes: z.number().int().min(0),
});
export type BookMemories = z.infer<typeof BookMemoriesSchema>;
