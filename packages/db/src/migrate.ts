// Lokal kørsel: `pnpm migrate`. I prod migrerer api-containeren selv ved start.
import { migrateDb } from './migrate-db';

await migrateDb(process.env.DATABASE_URL!);
console.log('migrate: færdig');
