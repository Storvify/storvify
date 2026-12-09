import type { Db, Tx } from '@storvify/db';
import { and, eq, sql } from 'drizzle-orm';
import { boolean, jsonb, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';

// Supabase ejer auth.users, så tabellen står kun her og ikke i @storvify/db,
// hvor drizzle-kit ville lave migrations til den. Kun de kolonner, vi læser.
export const authUsersWithEmail = pgSchema('auth').table('users', {
  id: uuid('id').primaryKey(),
  email: text('email'),
  // Gaver sendt til mailen ligger på kontoen, når mailen er bekræftet.
  emailConfirmedAt: timestamp('email_confirmed_at', { withTimezone: true }),
  // Til kunder i admin (#86).
  lastSignInAt: timestamp('last_sign_in_at', { withTimezone: true }),
  isAnonymous: boolean('is_anonymous'),
  rawAppMetaData: jsonb('raw_app_meta_data'),
});

/** Brugerens mail, eller null, hvis brugeren ikke findes eller ikke har en. */
export async function emailOf(db: Db | Tx, userId: string): Promise<string | null> {
  const [user] = await db
    .select({ email: authUsersWithEmail.email })
    .from(authUsersWithEmail)
    .where(eq(authUsersWithEmail.id, userId));
  return user?.email ?? null;
}

/**
 * Id'et på en bruger med mailen, uanset store og små bogstaver i auth.users.
 * `email` skal allerede være med små bogstaver. Med `excludeAnonymous` tæller
 * anonyme brugere ikke med.
 */
export async function userIdByEmail(
  db: Db | Tx,
  email: string,
  { excludeAnonymous = false }: { excludeAnonymous?: boolean } = {},
): Promise<string | null> {
  const [user] = await db
    .select({ id: authUsersWithEmail.id })
    .from(authUsersWithEmail)
    .where(
      and(
        eq(sql`lower(${authUsersWithEmail.email})`, email),
        excludeAnonymous ? sql`${authUsersWithEmail.isAnonymous} is not true` : undefined,
      ),
    )
    .limit(1);
  return user?.id ?? null;
}
