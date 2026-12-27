import { and, isNull, lt, sql } from 'drizzle-orm';
import type { Db } from './client';
import { supportThreads } from './schema';

/**
 * Sletter tråde uden konto, hvis seneste besked er over `months` måneder gammel
 * (docs/RETENTION.md). Beskeder, vedhæftninger og feedback lavet ud fra en
 * besked følger med via cascade. Tråde med en konto slettes med kontoen.
 */
export async function deleteExpiredThreads(db: Db, months: number): Promise<number> {
  const gone = await db
    .delete(supportThreads)
    .where(
      and(
        isNull(supportThreads.userId),
        lt(supportThreads.lastMessageAt, sql`now() - make_interval(months => ${months}::int)`),
      ),
    )
    .returning({ id: supportThreads.id });
  return gone.length;
}
