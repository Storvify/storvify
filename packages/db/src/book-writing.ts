import { eq } from 'drizzle-orm';
import type { Db } from './client';
import { bookWritings } from './schema';

/**
 * Markerer, at bogen skrives. Kun én skrivning ad gangen: en fejlet startes
 * igen, en igangværende eller færdig røres ikke. Giver false, når skrivningen
 * ikke blev startet. Bruges af api'en (dispositionen er valgt) og workeren
 * (dispositionen blev valgt automatisk).
 */
export async function startBookWriting(db: Db, bookId: string): Promise<boolean> {
  const started = await db
    .insert(bookWritings)
    .values({ bookId, status: 'writing' })
    .onConflictDoUpdate({
      target: bookWritings.bookId,
      set: { status: 'writing', error: null },
      setWhere: eq(bookWritings.status, 'failed'),
    })
    .returning({ bookId: bookWritings.bookId });
  return started.length > 0;
}
