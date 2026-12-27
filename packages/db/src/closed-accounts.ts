import { and, eq, gte, inArray, isNull, lt, notExists, notInArray } from 'drizzle-orm';
import type { Db } from './client';
import type { NewHandover } from './handovers';
import { bookHandovers, books, creditEntries, orders, profiles } from './schema';

/**
 * Sletter de bøger helt, der blev slettet før `cutoff`. Betalte køb bevares med
 * book_id null; et køb, der aldrig blev betalt, følger bogen. Bogens filer skal
 * være slettet først, for cascade tager kun rækkerne.
 */
export async function deleteExpiredBooks(db: Db, cutoff: Date): Promise<number> {
  return db.transaction(async (tx) => {
    const expired = tx.select({ id: books.id }).from(books).where(lt(books.deletedAt, cutoff));
    const unpaid = and(isNull(orders.paidAt), inArray(orders.bookId, expired));
    // Reserveret kredit først: uden købet kan den ikke findes og gives tilbage.
    await tx
      .delete(creditEntries)
      .where(
        and(
          lt(creditEntries.amount, 0),
          inArray(creditEntries.orderId, tx.select({ id: orders.id }).from(orders).where(unpaid)),
        ),
      );
    await tx.delete(orders).where(unpaid);
    const gone = await tx.delete(books).where(lt(books.deletedAt, cutoff)).returning({ id: books.id });
    return gone.length;
  });
}

/**
 * Lukker kontoen. Bøgerne får præcis samme tidspunkt, så en genåbning kan kende
 * dem fra bøger, brugeren selv har slettet. En bog, der gives videre, skjules
 * ikke; den afgøres af settleHandovers. False, hvis kontoen allerede er lukket.
 */
export async function closeAccount(
  // Også en transaktion, så loggen kan skrives sammen med lukningen.
  db: Pick<Db, 'transaction'>,
  userId: string,
  now: Date,
  handovers: NewHandover[] = [],
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [closed] = await tx
      .update(profiles)
      .set({ closedAt: now, closeReminderAt: null })
      .where(and(eq(profiles.id, userId), isNull(profiles.closedAt)))
      .returning({ id: profiles.id });
    if (!closed) return false;
    if (handovers.length > 0) await tx.insert(bookHandovers).values(handovers);
    const kept = handovers.map(({ bookId }) => bookId);
    await tx
      .update(books)
      .set({ deletedAt: now })
      .where(and(eq(books.creatorId, userId), isNull(books.deletedAt), notInArray(books.id, kept)));
    return true;
  });
}

/** Åbner kontoen igen. False, hvis den blev lukket før `cutoff`. */
export async function reopenAccount(db: Db, userId: string, cutoff: Date): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [profile] = await tx
      .select({ closedAt: profiles.closedAt })
      .from(profiles)
      .where(eq(profiles.id, userId))
      .for('update');
    if (!profile) return false;
    if (!profile.closedAt) return true;
    if (profile.closedAt < cutoff) return false;
    await tx
      .update(books)
      .set({ deletedAt: null })
      .where(and(eq(books.creatorId, userId), eq(books.deletedAt, profile.closedAt)));
    await tx
      .delete(bookHandovers)
      .where(inArray(bookHandovers.bookId, tx.select({ id: books.id }).from(books).where(eq(books.creatorId, userId))));
    await tx.update(profiles).set({ closedAt: null, closeReminderAt: null }).where(eq(profiles.id, userId));
    return true;
  });
}

/** Konti lukket før `cutoff`, hvis bøger er slettet helt (books.creator_id er restrict). */
export async function expiredAccounts(db: Db, cutoff: Date): Promise<string[]> {
  const rows = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(
      and(
        lt(profiles.closedAt, cutoff),
        notExists(db.select({ id: books.id }).from(books).where(eq(books.creatorId, profiles.id))),
      ),
    );
  return rows.map((row) => row.id);
}

/**
 * Konti, der skal have påmindelsen: lukket før `before`, men ikke før `cutoff`,
 * for dem er det for sent at åbne igen.
 */
export async function accountsToRemind(db: Db, cutoff: Date, before: Date) {
  const rows = await db
    .select({ id: profiles.id, name: profiles.name, locale: profiles.locale, closedAt: profiles.closedAt })
    .from(profiles)
    .where(and(gte(profiles.closedAt, cutoff), lt(profiles.closedAt, before), isNull(profiles.closeReminderAt)));
  return rows.map((row) => ({ ...row, closedAt: row.closedAt! }));
}
