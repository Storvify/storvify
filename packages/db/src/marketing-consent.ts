import { and, arrayContains, isNull } from 'drizzle-orm';
import { books, marketingConsents } from './schema';

/**
 * Et aktivt samtykke til at bruge bogens tekst i vores opslag: ikke trukket
 * tilbage, med scope "book", og bogen er ikke slettet. Forespørgslen skal
 * joine `books` på `marketing_consents.book_id`. Bruges af både api og worker,
 * så reglen kun står ét sted.
 */
export const activeBookTextConsent = and(
  isNull(marketingConsents.revokedAt),
  arrayContains(marketingConsents.scopes, ['book']),
  isNull(books.deletedAt),
);
