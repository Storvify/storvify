import { bookAccess, creditEntries, giftCards, type Db, type Tx } from '@storvify/db';
import { giftExpiresOn, giftValue, giftToday, type BookSample } from '@storvify/shared';
import { and, asc, eq, gt, gte, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { authUsersWithEmail } from '../db/auth-users';

/**
 * Kredit i kroner (docs/DOMAIN.md, "Kredit"). Et indløst gavekort giver
 * kredit, og kreditten trækkes fra, når brugeren køber en bog. Beløb er i
 * øre. Hovedbogen står i credit_entries.
 */

type Exec = Db | Tx;
type Price = NonNullable<BookSample['price']>;

/**
 * Gaver, der er sendt til brugerens bekræftede mail, ligger på kontoen uden
 * kode (docs/DOMAIN.md, "Kredit"): de indløses af brugeren. Ikke annullerede,
 * ikke udløbne og kun dem, mailen er gået af sted med. Store og små
 * bogstaver er ligegyldige. Svarer med de gaver, der blev indløst nu, så
 * kalderen kan bede workeren takke køberen.
 */
async function claimGiftsByEmail(db: Exec, userId: string): Promise<string[]> {
  const [user] = await db
    .select({ email: authUsersWithEmail.email })
    .from(authUsersWithEmail)
    .where(and(eq(authUsersWithEmail.id, userId), isNotNull(authUsersWithEmail.emailConfirmedAt)));
  const email = user?.email?.trim().toLowerCase();
  if (!email) return [];
  const gifts = await db
    .select({ id: giftCards.id, paidAt: giftCards.paidAt, issueReason: giftCards.issueReason })
    .from(giftCards)
    .where(
      and(
        sql`lower(trim(${giftCards.recipientEmail})) = ${email}`,
        isNull(giftCards.redeemedBy),
        isNull(giftCards.cancelledAt),
        isNotNull(giftCards.paidAt),
        isNotNull(giftCards.sentAt),
      ),
    );
  const claimed: string[] = [];
  for (const gift of gifts) {
    if (giftExpiresOn(gift.paidAt!, gift.issueReason) < giftToday()) continue;
    // Kun hvis ingen andre har indløst den imens.
    const [row] = await db
      .update(giftCards)
      .set({ redeemedBy: userId, redeemedAt: new Date() })
      .where(and(eq(giftCards.id, gift.id), isNull(giftCards.redeemedBy), isNull(giftCards.cancelledAt)))
      .returning({ id: giftCards.id });
    if (row) claimed.push(row.id);
  }
  return claimed;
}

/**
 * Giver kredit for brugerens indløste gaver, der ikke har givet kredit endnu.
 * Et købt gavekort giver det, køberen betalte. Et udstedt fra admin har intet
 * beløb og giver grundprisen plus prisen for de ekstra sider. Idempotent, så
 * den kan kaldes, hver gang kreditten læses; så får også gaver, der blev
 * indløst før kreditten fandtes, deres kredit. En gave, der allerede har
 * betalt en bog (book_id), giver ingen. Gaver sendt til brugerens mail
 * indløses først; dem svarer den med.
 */
export async function grantGiftCredit(db: Exec, userId: string, base: Price | null): Promise<string[]> {
  const claimed = await claimGiftsByEmail(db, userId);
  const gifts = await db
    .select({
      id: giftCards.id,
      amount: giftCards.amount,
      currency: giftCards.currency,
      extraPages: giftCards.extraPages,
      paidAt: giftCards.paidAt,
      issueReason: giftCards.issueReason,
    })
    .from(giftCards)
    .leftJoin(creditEntries, eq(creditEntries.giftCardId, giftCards.id))
    .where(
      and(
        eq(giftCards.redeemedBy, userId),
        isNotNull(giftCards.paidAt),
        isNull(giftCards.bookId),
        isNull(creditEntries.id),
      ),
    );
  for (const gift of gifts) {
    // Uden grundprisen kan et udstedt gavekort ikke værdisættes. Så prøves
    // det igen næste gang.
    const value = giftValue(gift, base);
    if (!value?.amount) continue;
    await db
      .insert(creditEntries)
      .values({
        userId,
        amount: value.amount,
        currency: value.currency,
        expiresOn: giftExpiresOn(gift.paidAt!, gift.issueReason),
        giftCardId: gift.id,
      })
      .onConflictDoNothing();
  }
  return claimed;
}

// Tildelinger, der ikke er udløbet og har noget tilbage, dem der udløber
// først, først. Uden valuta i alle valutaer. Med lock låses de, så to køb
// ikke bruger samme kredit.
async function openGrants(db: Exec, userIds: string[], currency?: string, lock = false) {
  if (userIds.length === 0) return [];
  const query = db
    .select({
      id: creditEntries.id,
      userId: creditEntries.userId,
      currency: creditEntries.currency,
      amount: creditEntries.amount,
    })
    .from(creditEntries)
    .where(
      and(
        inArray(creditEntries.userId, userIds),
        currency ? eq(creditEntries.currency, currency) : undefined,
        gt(creditEntries.amount, 0),
        gte(creditEntries.expiresOn, giftToday()),
      ),
    )
    .orderBy(asc(creditEntries.expiresOn), asc(creditEntries.createdAt));
  const grants = lock ? await query.for('update') : await query;
  return (await withLeft(db, grants)).filter((grant) => grant.left > 0);
}

// Det, der er tilbage af hver tildeling: tildelingen plus dens forbrug.
async function withLeft<T extends { id: string; amount: number }>(db: Exec, grants: T[]) {
  if (grants.length === 0) return [];
  const uses = await db
    .select({ grantId: creditEntries.grantId, used: sql<number>`sum(${creditEntries.amount})::int` })
    .from(creditEntries)
    .where(
      inArray(
        creditEntries.grantId,
        grants.map((grant) => grant.id),
      ),
    )
    .groupBy(creditEntries.grantId);
  const used = new Map(uses.map((use) => [use.grantId, use.used]));
  return grants.map((grant) => ({ ...grant, left: grant.amount + (used.get(grant.id) ?? 0) }));
}

/**
 * Kreditten, der er tilbage fra hvert af gavekortene, i øre. Et gavekort, der
 * ikke har givet kredit, er ikke med. Udløbet kredit er med; den kan bare
 * ikke bruges.
 */
export async function giftCreditLeft(
  db: Exec,
  giftCardIds: string[],
): Promise<Map<string, { amount: number; currency: string }>> {
  if (giftCardIds.length === 0) return new Map();
  const grants = await db
    .select({
      id: creditEntries.id,
      giftCardId: creditEntries.giftCardId,
      amount: creditEntries.amount,
      currency: creditEntries.currency,
    })
    .from(creditEntries)
    .where(and(inArray(creditEntries.giftCardId, giftCardIds), gt(creditEntries.amount, 0)));
  return new Map(
    (await withLeft(db, grants)).map((grant) => [grant.giftCardId!, { amount: grant.left, currency: grant.currency }]),
  );
}

/** Brugerens kredit i øre i valutaen. */
export async function creditBalance(db: Exec, userId: string, currency: string): Promise<number> {
  const grants = await openGrants(db, [userId], currency);
  return grants.reduce((sum, grant) => sum + grant.left, 0);
}

/**
 * Kreditten i øre pr. valuta for hver af brugerne, efter samme regel som
 * creditBalance. Til visning: giver ikke kredit for gaver, der mangler den.
 */
export async function creditBalances(
  db: Exec,
  userIds: string[],
): Promise<Map<string, { amount: number; currency: string }[]>> {
  const balances = new Map<string, { amount: number; currency: string }[]>();
  for (const grant of await openGrants(db, userIds)) {
    const list = balances.get(grant.userId) ?? [];
    const entry = list.find((money) => money.currency === grant.currency);
    if (entry) entry.amount += grant.left;
    else list.push({ amount: grant.left, currency: grant.currency });
    balances.set(grant.userId, list);
  }
  return balances;
}

/**
 * Reserverer op til `max` øre af brugerens kredit til ordren og svarer med,
 * hvor meget der blev reserveret. Skal kaldes i en transaktion.
 */
export async function reserveCredit(
  tx: Tx,
  userId: string,
  orderId: string,
  currency: string,
  max: number,
): Promise<number> {
  let taken = 0;
  for (const grant of await openGrants(tx, [userId], currency, true)) {
    if (taken >= max) break;
    const amount = Math.min(grant.left, max - taken);
    await tx.insert(creditEntries).values({ userId, amount: -amount, currency, grantId: grant.id, orderId });
    taken += amount;
  }
  return taken;
}

/** Giver kreditten tilbage, som en ubetalt ordre havde reserveret. */
export async function releaseCredit(db: Exec, orderId: string): Promise<void> {
  await db.delete(creditEntries).where(and(eq(creditEntries.orderId, orderId), lt(creditEntries.amount, 0)));
}

/**
 * Når kredit fra et gavekort har betalt en bog: gaven peger på bogen, og
 * køberen af gaven kan læse og lytte, når bogen er færdig (docs/DOMAIN.md,
 * "Adgang til en bog"). Kun én gave kan pege på en bog.
 */
export async function linkGiftsToBook(tx: Tx, orderId: string, bookId: string, creatorId: string): Promise<void> {
  const grant = alias(creditEntries, 'grant');
  const gifts = await tx
    .selectDistinct({ id: giftCards.id, purchaserId: giftCards.purchaserId, bookId: giftCards.bookId })
    .from(creditEntries)
    .innerJoin(grant, eq(grant.id, creditEntries.grantId))
    .innerJoin(giftCards, eq(giftCards.id, grant.giftCardId))
    .where(eq(creditEntries.orderId, orderId));
  if (gifts.length === 0) return;
  const [linked] = await tx.select({ id: giftCards.id }).from(giftCards).where(eq(giftCards.bookId, bookId));
  const first = gifts.find((gift) => gift.bookId === null);
  if (!linked && first) {
    await tx
      .update(giftCards)
      .set({ bookId })
      .where(and(eq(giftCards.id, first.id), isNull(giftCards.bookId)));
  }
  const buyers = [...new Set(gifts.flatMap((gift) => (gift.purchaserId && gift.purchaserId !== creatorId ? [gift.purchaserId] : [])))];
  if (buyers.length > 0) {
    await tx
      .insert(bookAccess)
      .values(buyers.map((userId) => ({ bookId, userId, role: 'recipient' as const })))
      .onConflictDoNothing();
  }
}
