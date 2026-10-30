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
    hero: { heading: 'Hver historie fortjener en bog', cta: 'Kom i gang' },
    pricing: {
      heading: 'Priser',
      plans: [{ name: 'Bog', price: '—', features: ['Interview', 'Trykt bog', 'Lydbog'] }],
    },
    faq: {
      heading: 'Ofte stillede spørgsmål',
      items: [{ q: 'Hvordan fungerer det?', a: 'Du svarer på spørgsmål, og vi skriver bogen.' }],
    },
  },
  en: {
    title: 'Storvify – Preserve life stories as books and audiobooks',
    description: 'Tell your story in an interview and get it written as a beautiful book with audio.',
    login: 'Log in',
    hero: { heading: 'Every story deserves a book', cta: 'Get started' },
    pricing: {
      heading: 'Pricing',
      plans: [{ name: 'Book', price: '—', features: ['Interview', 'Printed book', 'Audiobook'] }],
    },
    faq: {
      heading: 'Frequently asked questions',
      items: [{ q: 'How does it work?', a: 'You answer questions, and we write the book.' }],
    },
  },
} satisfies Record<Locale, unknown>;
