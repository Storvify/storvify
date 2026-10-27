import { z } from 'zod';

export const LocaleSchema = z.enum(['da', 'en']);
export type Locale = z.infer<typeof LocaleSchema>;

export const DEFAULT_LOCALE: Locale = 'da';
