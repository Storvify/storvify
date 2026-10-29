// Køres af containeren før api'en starter (se Dockerfile). Fejler den, starter
// api'en ikke, og Coolify beholder den gamle container.
import { migrateDb } from '@storvify/db';
import { ENV } from 'varlock/env';

void migrateDb(ENV.DATABASE_URL).then(() => console.log('migrate: færdig'));
