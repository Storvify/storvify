import { adminActions, giftCards } from '@storvify/db';
import { sql, type SQL } from 'drizzle-orm';

/**
 * En testbruger er en, vi har givet et gavekort med grunden "Test": udstedt fra
 * brugerens side i admin, eller indløst af brugeren. Ingen kolonne på
 * profilen; gavekortene og loggen er kilden, så de to aldrig siger noget
 * forskelligt. Testbrugere står i Brugere, men tæller ikke på overblikket.
 */
export function isTester(profileId: unknown): SQL<boolean> {
  return sql<boolean>`(
    exists (select 1 from ${giftCards} tg where tg.issue_reason = 'test' and tg.redeemed_by = ${profileId})
    or exists (select 1 from ${adminActions} ta where ta.action = 'gift_issued' and ta.reason = 'test' and ta.customer_id = ${profileId})
  )`;
}
