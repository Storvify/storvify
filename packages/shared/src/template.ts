import { z } from 'zod';

/**
 * Bogtyperne i opsætningen. Skabelonerne bag dem ligger i @storvify/prompts.
 * Kærlighedshistorie, mindebog og godnathistorie kommer senere: de kræver
 * flere fortællere, at man fortæller om en anden, eller fiktion.
 */
export const BookTemplateIdSchema = z.enum(['one-chapter', 'life-story', 'legacy']);
export type BookTemplateId = z.infer<typeof BookTemplateIdSchema>;
