import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { createDb, type Db } from '@storvify/db';
import { createClient } from '@supabase/supabase-js';
import { ENV } from 'varlock/env';

export const DB = Symbol('DB');

// Supabase med den hemmelige nøgle: Storage (private buckets uden policies)
// og Auth-admin. Kun på serveren.
function createSupabase() {
  return createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export type Supabase = ReturnType<typeof createSupabase>;

export const SUPABASE = Symbol('SUPABASE');

/**
 * Injicer med `@Inject(DB) private readonly db: Db` og
 * `@Inject(SUPABASE) private readonly supabase: Supabase`.
 */
@Global()
@Module({
  providers: [
    { provide: DB, useFactory: () => createDb(ENV.DATABASE_URL) },
    { provide: SUPABASE, useFactory: createSupabase },
  ],
  exports: [DB, SUPABASE],
})
export class DbModule implements OnApplicationShutdown {
  constructor(@Inject(DB) private readonly db: Db) {}

  async onApplicationShutdown() {
    await this.db.$client.end();
  }
}
