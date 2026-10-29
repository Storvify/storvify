import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  out: './drizzle',
  casing: 'snake_case',
  // Supabase ejer auth, storage og rollerne. Drizzle rører kun public.
  schemaFilter: ['public'],
  entities: { roles: { provider: 'supabase' } },
});
