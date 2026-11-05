import { z } from 'zod';

/**
 * Bogtyperne i opsætningen. Skabelonerne bag dem ligger i @storvify/prompts.
 * De tre første er guidede (faste emner), `free` er Fortæl frit: brugeren
 * indtaler minder, og AI'en finder emnerne bagefter (docs/BOOK_FLOWS.md).
 * Kærlighedshistorie, mindebog og godnathistorie kommer senere: de kræver
 * flere fortællere, at man fortæller om en anden, eller fiktion.
 */
export const BookTemplateIdSchema = z.enum(['one-chapter', 'life-story', 'legacy', 'free']);
export type BookTemplateId = z.infer<typeof BookTemplateIdSchema>;
