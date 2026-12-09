import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * Forbinder via Supabases pooler i session mode (port 5432, .env.schema):
 * hver forbindelse har sin egen forbindelse til databasen. Transaction mode
 * (port 6543) er til serverless; dér hang forespørgsler midt i sig selv og
 * blokerede poolen. Prepared statements er stadig slået fra, så klienten også
 * virker mod transaction mode.
 */
export function createDb(url: string) {
  // onnotice: Postgres' NOTICEs (fx "already exists, skipping") skal ikke i loggen.
  // idle_timeout: ubrugte forbindelser lukkes efter 20 sekunder. Ellers lever de
  // for evigt, og en forbindelse, som netværket har lukket i stilhed, kan hænge
  // og blokere poolen. max_lifetime (30-60 min) og connect_timeout (30 s) er
  // allerede sat som standard i postgres.js.
  const client = postgres(url, { prepare: false, max: 5, idle_timeout: 20, onnotice: () => {} });
  return drizzle(client, { schema, casing: 'snake_case' });
}

export type Db = ReturnType<typeof createDb>;

/** En åben transaktion, som `db.transaction` giver sin callback. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** Postgres' fejlkode for brud på en unik nøgle. */
const UNIQUE_VIOLATION = '23505';

/** Om fejlen er et brud på en unik nøgle. Drizzle lægger tit Postgres' fejl i `cause`. */
export function isUniqueViolation(error: unknown): boolean {
  const code = (e: unknown) => (e as { code?: string } | null)?.code;
  return code(error) === UNIQUE_VIOLATION || code((error as { cause?: unknown } | null)?.cause) === UNIQUE_VIOLATION;
}
