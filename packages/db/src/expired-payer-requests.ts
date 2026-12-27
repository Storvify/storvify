import { lt, sql } from 'drizzle-orm';
import type { Db } from './client';
import { bookPayers } from './schema';

/**
 * Sletter forespørgsler til en voksen om at betale, når de er for gamle, også
 * de brugte: købet står på ordren (docs/RETENTION.md).
 */
export async function deleteExpiredPayerRequests(db: Db, days: number): Promise<void> {
  await db.delete(bookPayers).where(lt(bookPayers.createdAt, sql`now() - make_interval(days => ${days}::int)`));
}
