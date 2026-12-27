import { sql } from 'drizzle-orm';
import { check, foreignKey, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { bookAccess, books } from './books';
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

/**
 * Den, der skal passe på bogen efter ejeren, valgt i "Del bog" (docs/DOMAIN.md,
 * "Giv bogen videre"). Én pr. bog, og kun en med adgang: fjernes adgangen,
 * forsvinder valget. Ikke en kolonne i book_access, for dér kan modtageren læse
 * sin egen række. RLS uden policies: kun api og worker.
 */
export const bookHeirs = pgTable(
  'book_heirs',
  {
    bookId: uuid().primaryKey(),
    userId: uuid().notNull(),
    // Teksten, ejeren sagde ja til (HEIR_CONSENT_VERSION).
    consentVersion: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      name: 'book_heirs_book_access_fk',
      columns: [t.bookId, t.userId],
      foreignColumns: [bookAccess.bookId, bookAccess.userId],
    }).onDelete('cascade'),
  ],
).enableRLS();
