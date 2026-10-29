import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * Forbinder via Supabases transaction pooler (port 6543). Den deler
 * forbindelser mellem klienter, så prepared statements skal slås fra.
 */
export function createDb(url: string) {
  const client = postgres(url, { prepare: false, max: 5 });
  return drizzle(client, { schema, casing: 'snake_case' });
}

export type Db = ReturnType<typeof createDb>;
