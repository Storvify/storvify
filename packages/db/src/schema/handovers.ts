import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt } from './columns';
import { profiles } from './profiles';

/**
 * En bog, fortælleren vil give videre, når kontoen slettes (docs/DOMAIN.md).
 * Rækken findes kun i de 30 dage. RLS uden policies: kun api og worker.
 */
export const bookHandovers = pgTable(
  'book_handovers',
  {
    bookId: uuid().primaryKey().references(() => books.id, { onDelete: 'cascade' }),
    toUserId: uuid().notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    // Teksten, fortælleren sagde ja til (HANDOVER_CONSENT_VERSION).
    consentVersion: text().notNull(),
    acceptedAt: timestamp({ withTimezone: true }),
    declinedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index('book_handovers_to_user_id_idx').on(t.toUserId),
    check('book_handovers_one_answer_check', sql`${t.acceptedAt} is null or ${t.declinedAt} is null`),
  ],
).enableRLS();
