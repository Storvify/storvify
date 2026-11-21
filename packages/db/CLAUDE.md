# packages/db

Drizzle-skema, migrations og seed for Supabase Postgres.

## Regler

- **`src/schema/*.ts` er den primære kilde til databasestrukturen.** Tabeller,
  kolonner, indekser, constraints og RLS-policies ændres her, aldrig direkte i
  Supabase Studio eller i en genereret migration.
- **Migrations genereres, men gennemgås før de køres.** SQL'en laves med
  `pnpm generate --name=<navn>` i `drizzle/`. Vis SQL'en til brugeren og få et ja,
  før `pnpm migrate` køres eller ændringen pushes til `main` (api-containeren
  migrerer prod ved deploy). Ret aldrig i en migration, der allerede er kørt. Lav en ny.
- **Drizzle håndterer ikke Supabase RLS af sig selv.** Drizzle skriver kun det,
  der står eksplicit i skemaet: `.enableRLS()` og hver `pgPolicy(...)`. En ny
  tabel uden dem har RLS slået fra og er åben for `anon` og `authenticated`
  via Supabases API. Efter hver migration tjekkes det i databasen
  (`relrowsecurity` i `pg_class` og `pg_policies`) og med Supabases security
  advisors.
- **api og worker forbinder som `postgres` og omgår RLS.** RLS er et ekstra lag
  for klienter med publishable key. Adgangskontrollen ligger i api.
- Funktioner, triggere, grants og buckets kan Drizzle ikke udtrykke. De ligger
  i håndskrevne migrations (`drizzle-kit generate --custom`).
- Statusser gemmes som `text` med en check-constraint fra zod-enums i
  `@storvify/shared`, ikke som Postgres-enum.
- Forbindelsen går gennem Supabases pooler i session mode (port 5432), ikke
  transaction mode (port 6543), hvor forespørgsler hang og blokerede poolen.
  Prepared statements er stadig slået fra, og `migrateDb()` migrerer med
  `createDb()` i stedet for `drizzle-kit migrate`.
