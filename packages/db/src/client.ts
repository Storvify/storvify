import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * Forbinder via Supabases transaction pooler (port 6543). Den deler
 * forbindelser mellem klienter, så prepared statements skal slås fra.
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
