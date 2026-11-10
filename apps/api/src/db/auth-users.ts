import { pgSchema, text, uuid } from 'drizzle-orm/pg-core';

// Supabase ejer auth.users, så tabellen står kun her og ikke i @storvify/db,
// hvor drizzle-kit ville lave migrations til den. Kun de kolonner, vi læser.
export const authUsersWithEmail = pgSchema('auth').table('users', {
  id: uuid('id').primaryKey(),
  email: text('email'),
});
