import { sql } from 'drizzle-orm';
import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt } from './columns';
import { profiles } from './profiles';

/**
 * En voksen, som skaberen har bedt betale for bogen (docs/DOMAIN.md, "En voksen
 * betaler"). Giver ingen adgang til bogen, og derfor ikke en række i
 * book_access: ældre mobilapps kender kun rollerne creator og recipient. Uden
 * policies: kun api'en læser tabellen.
 */
export const bookPayers = pgTable(
  'book_payers',
  {
    id: uuid().primaryKey().defaultRandom(),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    invitedBy: uuid()
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    // Null, når bogen er betalt, eller forespørgslen er lukket.
    email: text(),
    token: text().notNull().unique(),
    // Længden, skaberen har valgt.
    pages: integer().notNull(),
    // Kontoen, linket først blev åbnet med. Kun den kan bruge det.
    payerId: uuid().references(() => profiles.id, { onDelete: 'cascade' }),
    declinedAt: timestamp({ withTimezone: true }),
    // Trukket tilbage af skaberen.
    closedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    // Én åben forespørgsel pr. bog, så to voksne ikke betaler for den samme.
    uniqueIndex('book_payers_open_key').on(t.bookId).where(sql`${t.closedAt} is null`),
    index('book_payers_payer_id_idx').on(t.payerId),
    index('book_payers_invited_by_idx').on(t.invitedBy),
  ],
).enableRLS();
