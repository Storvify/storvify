import { sql, type SQL } from 'drizzle-orm';
import { timestamp } from 'drizzle-orm/pg-core';

export const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

// Al skrivning går gennem api, så updated_at sættes af Drizzle, ikke af en trigger.
export const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/**
 * Check-constraint ud fra en zod-enums værdier. Statusser gemmes som text i
 * stedet for et Postgres-enum, fordi værdier skal kunne fjernes igen (#16).
 */
export const oneOf = (column: string, values: readonly string[]): SQL =>
  sql.raw(`${column} in (${values.map((v) => `'${v}'`).join(', ')})`);

/** Check-constraint for en text[]-kolonne: mindst én værdi, og kun værdier fra zod-enummet. */
export const subsetOf = (column: string, values: readonly string[]): SQL =>
  sql.raw(`cardinality(${column}) > 0 and ${column} <@ array[${values.map((v) => `'${v}'`).join(', ')}]::text[]`);
