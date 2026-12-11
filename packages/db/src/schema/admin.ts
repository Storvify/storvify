import {
  AdminActionSchema,
  AdminTargetSchema,
  GiftIssueReasonSchema,
  type AdminAction,
  type AdminTarget,
  type GiftIssueReason,
} from '@storvify/shared';
import { index, check, date, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { authUsers } from 'drizzle-orm/supabase';
import { createdAt, oneOf, updatedAt } from './columns';
import { profiles } from './profiles';

/**
 * Log over det, vi gør og ændrer i admin: gavekort, sager, feedback,
 * spørgsmålsbanken og AI-spørgsmålene. Til os selv ("hvem gjorde hvad?") og
 * til GDPR, når vi ændrer i en kundes data. En række om en kunde slettes med
 * kunden. Uden policies: kun api'en læser og skriver.
 */
export const adminActions = pgTable(
  'admin_actions',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Den af os, der gjorde det. Bliver stående, hvis medarbejderen slettes.
    staffId: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    // Null, når handlingen ikke rammer en konto (fx en gave til en mail).
    customerId: uuid().references(() => profiles.id, { onDelete: 'cascade' }),
    action: text().$type<AdminAction>().notNull(),
    targetType: text().$type<AdminTarget>().notNull(),
    targetId: uuid().notNull(),
    // Grunden til et udstedt gavekort; null for de andre handlinger.
    reason: text().$type<GiftIssueReason>(),
    note: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index('admin_actions_customer_id_idx').on(t.customerId),
    index('admin_actions_target_id_idx').on(t.targetId),
    index('admin_actions_created_at_idx').on(t.createdAt),
    check('admin_actions_action_check', oneOf('action', AdminActionSchema.options)),
    check('admin_actions_target_type_check', oneOf('target_type', AdminTargetSchema.options)),
    check('admin_actions_reason_check', oneOf('reason', GiftIssueReasonSchema.options)),
  ],
).enableRLS();

/**
 * Vores faste udgifter pr. måned (server, Supabase, abonnementer), som vi
 * selv retter i admin. Bruges til break-even i omkostningerne (#107). Intet om
 * kunderne. Uden policies: kun api'en læser og skriver.
 */
export const fixedCosts = pgTable('fixed_costs', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  // Øre pr. måned.
  amount: integer().notNull(),
  // Den af os, der sidst rettede den.
  changedBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}).enableRLS();

/**
 * Datoen, omkostningerne tæller fra (#107), så forbrug og køb fra test før
 * lanceringen ikke tæller med. Den nyeste række gælder; rækkerne er loggen
 * over ændringer. null tæller alt med. Uden policies: kun api'en.
 */
export const costSettings = pgTable('cost_settings', {
  id: uuid().primaryKey().defaultRandom(),
  // Dansk dato.
  countsFrom: date({ mode: 'string' }),
  changedBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
}).enableRLS();
