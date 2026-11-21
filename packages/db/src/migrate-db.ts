import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb } from './client';

// drizzle/ ligger ved siden af dist/ og src/, uanset hvem der kalder.
const migrationsFolder = join(dirname(fileURLToPath(import.meta.url)), '../drizzle');

/**
 * Kører migrations i drizzle/. Bruger createDb() i stedet for `drizzle-kit
 * migrate`, så migrations går gennem samme forbindelse som api og worker
 * (uden prepared statements, som transaction mode ikke understøtter).
 */
export async function migrateDb(url: string): Promise<void> {
  const db = createDb(url);
  try {
    await migrate(db, { migrationsFolder });
  } finally {
    await db.$client.end();
  }
}
