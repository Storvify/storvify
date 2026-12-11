import { JobStatusSchema, type AiStep, type JobStatus } from '@storvify/shared';
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  numeric,
  pgPolicy,
  pgTable,
  real,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { authenticatedRole, authUid } from 'drizzle-orm/supabase';
import { bookAccess, books } from './books';
import { createdAt, oneOf, updatedAt } from './columns';

/** Ét produktionstrin for en bog. Idempotens og retry kommer med #12. */
export const generationJobs = pgTable(
  'generation_jobs',
  {
    id: uuid().primaryKey().defaultRandom(),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    step: text().notNull(),
    status: text().$type<JobStatus>().notNull().default('queued'),
    attempts: integer().notNull().default(0),
    error: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('generation_jobs_book_id_idx').on(t.bookId),
    check('generation_jobs_status_check', oneOf('status', JobStatusSchema.options)),
    // Brugeren må se status på sine egne bøgers jobs (live generationsstatus).
    pgPolicy('generation_jobs_select_with_access', {
      for: 'select',
      to: authenticatedRole,
      using: sql`exists (select 1 from ${bookAccess} where ${bookAccess.bookId} = ${t.bookId} and ${bookAccess.userId} = ${authUid})`,
    }),
  ],
).enableRLS();

/**
 * Ét AI-kald. job_id er valgfri, fordi interviewet kører i api uden job, og
 * loftet pr. bog skal tælle alle kald med. book_id er null for de få kald, der
 * ikke hører til en bog, så omkostningerne i admin også tæller dem med (#107).
 * Ingen policies: kun api og worker læser tabellen.
 */
export const aiUsage = pgTable(
  'ai_usage',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Null for kald, der ikke hører til en bog (SoMe-udkast, #107).
    bookId: uuid().references(() => books.id, { onDelete: 'cascade' }),
    jobId: uuid().references(() => generationJobs.id, { onDelete: 'set null' }),
    step: text().$type<AiStep>().notNull(),
    model: text().notNull(),
    inputTokens: integer().notNull(),
    outputTokens: integer().notNull(),
    // USD.
    cost: numeric({ precision: 12, scale: 6 }).notNull(),
    // Sandsynligheden fra Jev. Tom for tekstmodeller.
    confidence: real(),
    createdAt: createdAt(),
  },
  (t) => [index('ai_usage_book_id_idx').on(t.bookId), index('ai_usage_job_id_idx').on(t.jobId)],
).enableRLS();
