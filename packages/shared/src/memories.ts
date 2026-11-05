import { z } from 'zod';

/**
 * Fortæl frit (docs/STORY_FLOW.md): brugeren indtaler minder, når det
 * passer, og bogen kan skrives, når der er fortalt nok.
 */

/** Så meget skal der fortælles, før der er nok til en bog på 10 sider. */
export const FREE_TALK_MINIMUM_MINUTES = 45;

/** Tale er ca. 130 ord i minuttet. */
const WORDS_PER_MINUTE = 130;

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
