import { DEFAULT_LOCALE, LocaleSchema, type Locale } from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { check, pgPolicy, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { authenticatedRole, authUid, authUsers } from 'drizzle-orm/supabase';
import { createdAt, oneOf, updatedAt } from './columns';

/** Én række pr. bruger. Oprettes af triggeren `on_auth_user_created`. */
export const profiles = pgTable(
  'profiles',
  {
    id: uuid()
      .primaryKey()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    // Styrer UI, mails og fakturaer. Bogens sprog står på books.language.
    locale: text().$type<Locale>().notNull().default(DEFAULT_LOCALE),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('profiles_locale_check', oneOf('locale', LocaleSchema.options)),
    pgPolicy('profiles_select_own', {
      for: 'select',
      to: authenticatedRole,
      using: sql`${t.id} = ${authUid}`,
    }),
  ],
).enableRLS();
