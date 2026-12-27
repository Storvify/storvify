import { sql } from 'drizzle-orm';
import { check, date, index, integer, pgTable, text, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { createdAt } from './columns';
import { giftCards } from './gifts';
import { orders } from './orders';
import { profiles } from './profiles';

/**
 * Brugerens kredit i kroner (docs/DOMAIN.md, "Kredit"). En hovedbog: rækker
 * ændres ikke, de lægges til. En tildeling (amount > 0) kommer fra et
 * indløst gavekort og udløber med det. Et forbrug (amount < 0) trækker fra
 * én tildeling (grant_id) til en ordre. Et forbrug på en ubetalt ordre er en
 * reservation og slettes, hvis betalingen udløber. Saldoen er tildelinger,
 * der ikke er udløbet, plus deres forbrug. Uden policies: kun api'en læser
 * tabellen.
 */
export const creditEntries = pgTable(
  'credit_entries',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    // Øre. Positiv for en tildeling, negativ for et forbrug.
    amount: integer().notNull(),
    currency: text().notNull(),
    // Sidste dag (dansk dato), tildelingen kan bruges. Kun på tildelinger.
    expiresOn: date({ mode: 'string' }),
    // Gavekortet, tildelingen kom fra. Én tildeling pr. gave.
    giftCardId: uuid()
      .unique()
      .references(() => giftCards.id, { onDelete: 'set null' }),
    // Tildelingen, et forbrug trækker fra.
    grantId: uuid().references((): AnyPgColumn => creditEntries.id, { onDelete: 'cascade' }),
    // Ordren, et forbrug betalte. En betalt ordre bevares; en ubetalt slettes
    // med bogen og giver kreditten tilbage (deleteExpiredBooks).
    orderId: uuid().references(() => orders.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [
    check(
      'credit_entries_kind_check',
      sql`(${t.amount} > 0 and ${t.grantId} is null and ${t.expiresOn} is not null) or (${t.amount} < 0 and ${t.grantId} is not null)`,
    ),
    index('credit_entries_user_idx').on(t.userId),
    index('credit_entries_grant_idx').on(t.grantId),
    index('credit_entries_order_idx').on(t.orderId),
  ],
).enableRLS();
