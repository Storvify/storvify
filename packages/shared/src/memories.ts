import { z } from 'zod';

/**
 * Fortæl frit (docs/STORY_FLOW.md): brugeren indtaler minder, når det
 * passer, og bogen kan skrives, når der er fortalt nok.
 */

/** Så meget skal der fortælles, før der er nok til en bog på 10 sider. */
export const FREE_TALK_MINIMUM_MINUTES = 45;

/**
 * Så meget bør der fortælles under ét emne i et interview, før emnet har nok
 * til bogen. Et første bud; det er kun vejledende og låser ikke noget.
 */
export const TOPIC_ENOUGH_MINUTES = 5;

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

/** Minutterne under et emne: summen af svarene, talt som minder. */
export function topicMinutes(answers: { text: string | null; durationMs: number | null }[]) {
  return answers.reduce(
    (sum, answer) => sum + memoryMinutes({ content: answer.text, durationMs: answer.durationMs }),
    0,
  );
}

/**
 * Så stor en del af en fuld bog skal være fortalt, før den kan samles. En fuld
 * bog har TOPIC_ENOUGH_MINUTES under hvert emne. Man kan altid fortælle mere.
 */
export const BOOK_ENOUGH_SHARE = 0.7;

/**
 * Hvor fuld en guidet bog er, fra 0 til 1: de fortalte minutter mod en fuld
 * bog. Hvert emne tæller højst op til TOPIC_ENOUGH_MINUTES, så ét langt emne
 * ikke dækker over, at de andre mangler.
 */
export function bookFill(topicMinutes: number[]): number {
  if (topicMinutes.length === 0) return 0;
  const told = topicMinutes.reduce((sum, m) => sum + Math.min(m, TOPIC_ENOUGH_MINUTES), 0);
  return told / (topicMinutes.length * TOPIC_ENOUGH_MINUTES);
}

/**
 * Nok til en guidet bog: alle emner har et svar, og bogen er mindst
 * BOOK_ENOUGH_SHARE fuld. Api'en tjekker det samme, før fakta kan startes.
 */
export function enoughForBook(topics: { told: boolean; minutes: number }[]): boolean {
  return (
    topics.length > 0 &&
    topics.every((topic) => topic.told) &&
    bookFill(topics.map((topic) => topic.minutes)) >= BOOK_ENOUGH_SHARE
  );
}

export const MemorySchema = z.object({
  id: z.uuid(),
  kind: z.enum(['voice', 'text']),
  minutes: z.number().min(0),
  createdAt: z.iso.datetime(),
});
export type Memory = z.infer<typeof MemorySchema>;

export const BookMemoriesSchema = z.object({
  memories: z.array(MemorySchema),
  minutes: z.number().min(0),
  minimumMinutes: z.number().int().min(0),
});
export type BookMemories = z.infer<typeof BookMemoriesSchema>;
