import { and, isNull, not, sql, type SQL } from 'drizzle-orm';
import { adminActions, books, giftCards } from './schema';

/**
 * En testbruger er en, vi har givet et gavekort med grunden "Test": udstedt fra
 * brugerens side i admin, eller indløst af brugeren. Ingen kolonne på
 * profilen; gavekortene og loggen er kilden, så de to aldrig siger noget
 * forskelligt. Testbrugere står i Brugere, men tæller ikke på overblikket
 * eller i den daglige mail.
 */
export function isTester(profileId: unknown): SQL<boolean> {
  return sql<boolean>`(
    exists (select 1 from ${giftCards} tg where tg.issue_reason = 'test' and tg.redeemed_by = ${profileId})
    or exists (select 1 from ${adminActions} ta where ta.action = 'gift_issued' and ta.reason = 'test' and ta.customer_id = ${profileId})
  )`;
}

// Bøger og gavekort, der tæller i tallene: ikke slettede og ikke testbrugeres
// bøger, ikke testgavekort. Slettede bøger forsvinder helt efter 30 dage, så
// de ellers ville få de seneste uger til at se større ud end de før.
export const realBook = and(isNull(books.deletedAt), not(isTester(books.creatorId)));
export const realGift = sql`${giftCards.issueReason} is distinct from 'test'`;
