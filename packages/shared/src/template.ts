import { z } from 'zod';

/** Bogtyperne i opsætningen. Skabelonerne bag dem ligger i @storvify/prompts. */
export const BookTemplateIdSchema = z.enum([
  'life-story',
  'childhood',
  'love-story',
  'working-life',
  'legacy',
]);
export type BookTemplateId = z.infer<typeof BookTemplateIdSchema>;
