import {
  AdminActionSchema,
  AdminTargetSchema,
  GiftIssueReasonSchema,
  type AdminAction,
  type AdminTarget,
  type GiftIssueReason,
} from '@storvify/shared';
import { index, check, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { authUsers } from 'drizzle-orm/supabase';
import { createdAt, oneOf } from './columns';
import { profiles } from './profiles';

/**
 * Log over det, vi ændrer for en kunde i admin (#86): udsted, gensend og
 * annullér gavekort. Til os selv ("hvem gav den gave?") og til GDPR, fordi vi
 * ændrer i persondata. Rækken slettes med kunden. Uden policies: kun api'en
 * læser og skriver.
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
