import {
  StoreReportKindSchema,
  StoreReportStatusSchema,
  StoreSchema,
  type Store,
  type StoreReportKind,
  type StoreReportStatus,
} from '@storvify/shared';
import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { createdAt, oneOf, updatedAt } from './columns';
import { orders } from './orders';
import { refunds } from './refunds';

/**
 * Salg i mobilappen, der skal meldes til Apple eller Google (docs/DOMAIN.md,
 * "Køb i mobilappen"). Beløbet er kopieret hertil, og rækken overlever en
 * slettet bog, for meldingen er pligtig. Id'et er også meldingens id hos
 * butikken, så et nyt forsøg ikke tæller dobbelt. Uden policies: kun api'en og
 * workeren bruger tabellen.
 */
export const storeReports = pgTable(
  'store_reports',
  {
    id: uuid().primaryKey().defaultRandom(),
    store: text().$type<Store>().notNull(),
    kind: text().$type<StoreReportKind>().notNull(),
    status: text().$type<StoreReportStatus>().notNull().default('pending'),
    orderId: uuid().references(() => orders.id, { onDelete: 'set null' }),
    refundId: uuid().references(() => refunds.id, { onDelete: 'set null' }).unique(),
    // Refusionens salg.
    purchaseId: uuid(),
    token: text(),
    // I øre inkl. moms. 0 for unused.
    amount: integer().notNull(),
    currency: text().notNull(),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
    sendAfter: timestamp({ withTimezone: true }).notNull(),
    sentAt: timestamp({ withTimezone: true }),
    error: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('store_reports_pending_idx').on(t.sendAfter).where(sql`status = 'pending'`),
    uniqueIndex('store_reports_order_kind_idx')
      .on(t.orderId, t.kind)
      .where(sql`kind <> 'refund'`),
    check('store_reports_store_check', oneOf('store', StoreSchema.options)),
    check('store_reports_kind_check', oneOf('kind', StoreReportKindSchema.options)),
    check('store_reports_status_check', oneOf('status', StoreReportStatusSchema.options)),
  ],
).enableRLS();
