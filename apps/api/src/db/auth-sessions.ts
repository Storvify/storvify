import { pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';

// Supabase ejer auth.sessions, så tabellen står kun her og ikke i @storvify/db,
// hvor drizzle-kit ville lave migrations til den. Kun de kolonner, vi læser.
export const authSessions = pgSchema('auth').table('sessions', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }),
  // Uden tidszone, men Supabase skriver UTC.
  refreshedAt: timestamp('refreshed_at'),
  notAfter: timestamp('not_after', { withTimezone: true }),
  userAgent: text('user_agent'),
});
