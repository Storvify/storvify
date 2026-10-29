// Kører migrations i drizzle/. Bruger createDb() i stedet for `drizzle-kit
// migrate`, fordi drizzle-kit bruger prepared statements, som transaction
// pooleren ikke understøtter.
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb } from './index';

const db = createDb(process.env.DATABASE_URL!);
await migrate(db, { migrationsFolder: 'drizzle' });
console.log('migrate: færdig');
await db.$client.end();
