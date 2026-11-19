import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt } from './columns';
import { profiles } from './profiles';

/**
 * Skaberens invitationer til at læse og lytte til en bog (docs/DOMAIN.md,
 * "Adgang til en bog"). Med `email` er det en mail, vi har sendt, og den kan
 * bruges én gang. Uden er det et delelink, skaberen selv sender videre, og det
 * virker, til skaberen lukker det. Den, der åbner linket og logger ind, får en
 * `recipient`-række i book_access. Uden policies: kun api'en læser tabellen.
 */
export const bookInvites = pgTable(
  'book_invites',
  {
    id: uuid().primaryKey().defaultRandom(),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    invitedBy: uuid()
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    // Null for et delelink.
    email: text(),
    token: text().notNull().unique(),
    acceptedBy: uuid().references(() => profiles.id, { onDelete: 'set null' }),
    acceptedAt: timestamp({ withTimezone: true }),
    revokedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('book_invites_book_id_idx').on(t.bookId)],
).enableRLS();
