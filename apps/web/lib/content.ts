import type { Locale } from '@storvify/shared';
import { ENV } from 'varlock/env';

export const siteUrl: Record<Locale, string> = {
  da: ENV.WEB_URL_DA,
  en: ENV.WEB_URL_EN,
};

export const content = {
  da: {
    title: 'Storvify – Bevar livshistorier som bog og lydbog',
    description: 'Fortæl din historie i et interview, og få den skrevet som en smuk bog med lyd.',
    login: 'Log ind',
    toApp: 'Gå til mine bøger',
    hero: { heading: 'Hver historie fortjener en bog', cta: 'Kom i gang' },
  },
  en: {
    title: 'Storvify – Preserve life stories as books and audiobooks',
    description: 'Tell your story in an interview and get it written as a beautiful book with audio.',
    login: 'Log in',
    toApp: 'Go to my books',
    hero: { heading: 'Every story deserves a book', cta: 'Get started' },
  },
} satisfies Record<Locale, unknown>;
