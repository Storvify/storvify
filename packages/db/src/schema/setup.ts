import { SetupStepSchema, type SetupAnswers, type SetupStep } from '@storvify/shared';
import { sql } from 'drizzle-orm';
import {
  check,
  jsonb,
  pgPolicy,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { authenticatedRole, authUid } from 'drizzle-orm/supabase';
import { books } from './books';
import { createdAt, oneOf, updatedAt } from './columns';

/**
 * Svarene fra opsætningen af en bog, én række pr. trin (docs/STORY_FLOW.md).
 * completed_at er "check": hvilke trin der er klaret, og dermed hvor brugeren
 * skal fortsætte. answers valideres af SetupAnswersSchema i @storvify/shared og
 * gives til AI'en, når bogen skrives.
 */
export const bookSetupSteps = pgTable(
  'book_setup_steps',
  {
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    step: text().$type<SetupStep>().notNull(),
    answers: jsonb().$type<SetupAnswers[SetupStep]>().notNull(),
    completedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.bookId, t.step] }),
    // 'voice' er udgået, men der findes stadig rækker med det. Det fjernes fra
    // constrainten i en senere migration sammen med rækkerne (udvid, træk sammen).
    check('book_setup_steps_step_check', oneOf('step', [...SetupStepSchema.options, 'voice'])),
    pgPolicy('book_setup_steps_select_with_access', {
      for: 'select',
      to: authenticatedRole,
      using: sql`exists (select 1 from book_access ba where ba.book_id = ${t.bookId} and ba.user_id = ${authUid})`,
    }),
  ],
).enableRLS();
