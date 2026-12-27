import { check, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, oneOf } from './columns';

/**
 * Samtykkeloggen for markedsføringscookies på landingen: én række pr. ja eller
 * tilbagetrækning, så vi kan påvise samtykket. Ingen IP, browser eller konto.
 * Kun api'en skriver, så RLS er slået til uden policies.
 */
export const cookieConsents = pgTable(
  'cookie_consents',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Tilfældigt id fra browseren; står også i cookien sv_marketing.
    consentId: text().notNull(),
    choice: text().$type<'granted' | 'withdrawn'>().notNull(),
    textVersion: text().notNull(),
    // Hosten fra kaldets origin, fx storvify.dk.
    domain: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('cookie_consents_consent_id_idx').on(t.consentId),
    check('cookie_consents_choice_check', oneOf('choice', ['granted', 'withdrawn'])),
  ],
).enableRLS();
