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
