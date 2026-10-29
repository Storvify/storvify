# Deployment

## Miljøvariabler (varlock + Infisical)

Alle værdier ligger i Infisical, projekt "Storvify" på `eu.infisical.com`:
miljøet Development (slug `dev`) lokalt og Production (slug `prod`) på
serveren. Ingen værdier i filer.

- `.env.schema` i roden beskriver alle nøgler med type og om de er hemmelige.
- `apps/*/.env.schema` importerer kun de nøgler, appen bruger, via `pick=[...]`.
- Lokalt har rodens `.env.local` (gitignored) kun de fire bootstrapnøgler:
  `INFISICAL_PROJECT_ID`, `INFISICAL_ENVIRONMENT=dev`, `INFISICAL_CLIENT_ID`,
  `INFISICAL_CLIENT_SECRET`.
- I Coolify sættes de samme fire som env vars på hver app med
  `INFISICAL_ENVIRONMENT=prod`.
- Dev bruger samme Supabase-projekt som prod indtil der er rigtige brugere.
  Lokal Supabase (`supabase start`) kan sættes op senere.

### Fælder (fra Ranky og Arzonic)

- EU kræver `siteUrl="https://eu.infisical.com"`, ellers 401.
- Apps skal importere filen (`@import("../../.env.schema", pick=[...])`), ikke
  mappen. Mappe-importet ignorerer `pick` tavst.
- `INFISICAL_*` skal stå i hver apps pick-liste, ellers fejler `ref()`.
- `@varlock/infisical-plugin` skal ligge i rodens `dependencies`, fordi det
  resolves relativt til rodens schema.
- `setValuesBulk` har `enabled=not(isEmpty($INFISICAL_PROJECT_ID))`, så
  `varlock codegen` virker uden credentials (Docker-build). Ved opstart fejler
  hver manglende nøgle så stadig højlydt.
- En plain værdi i `.env.local` vinder over Infisical. Fjern gamle nøgler
  derfra.
- En kommentarlinje i et schema må ikke starte med `@`. varlock læser den som
  decorator.
- Lavt-entropi værdier som `prod` må ikke være `@sensitive`, ellers giver
  leak-scanneren falske positiver.
- web og app kan ikke bygge uden Infisical-credentials, fordi Next og Vite
  bager værdierne ind ved build.

## api: GitHub Actions → GHCR → Coolify

`.github/workflows/deploy-api.yml` kører ved push til `main`, når api, shared,
prompts, db, lockfilen eller rodens schema ændres:

1. Bygger `apps/api/Dockerfile` (turbo prune → install → build → prod-install).
2. Pusher `ghcr.io/storvify/storvify-api:latest` og `:<sha>`.
3. Kalder Coolifys deploy-endpoint (`POST /api/v1/deploy?uuid=…`) med
   `COOLIFY_TOKEN` og `COOLIFY_API_DEPLOY_WEBHOOK` (GitHub-secrets). Tokenet
   har kun deploy-rettighed, og API-adgang er slået til i Coolify.

Serveren bygger ikke selv, så den ikke løber tør for RAM under build. Imaget
kører først databasemigrations (`dist/migrate.js`) og starter derefter
`dist/main.js`, begge via `varlock run`. Healthcheck på `/health` (port 4000).
Fejler migrationen, starter api'en ikke, og Coolify beholder den gamle
container. Det kræver rolling updates i Coolify: healthcheck slået til og intet
fast containernavn eller host-port. Database-adgangen bliver derfor på
serveren, og GitHub skal kun bruge `COOLIFY_TOKEN` og
`COOLIFY_API_DEPLOY_WEBHOOK`.

I Coolify er api en Docker Image-app (`ghcr.io/storvify/storvify-api:latest`)
i projektet Storvify / production: domæne `https://api.storvify.com` (noindex),
exposed port 4000, ingen port mappings og ingen deployment commands. Env vars
er kun de fire `INFISICAL_*` med `INFISICAL_ENVIRONMENT=prod`
(`INFISICAL_CLIENT_SECRET` som literal). Serveren henter imaget, fordi root er
logget ind på GHCR med et classic token med kun `read:packages`.

worker, web og app har endnu ingen deploy.

## Server

- **VPS:** Webdock `storvify`, Ubuntu 24.04, 2 vCPU / 6 GB / 60 GB.
- **SSH:** `ssh storvify` (bruger `deploy`, sudo kræver password).
- **Coolify:** https://server.storvify.com. Port 8000/6001/6002/8080 er
  blokeret udefra af `coolify-port-guard.service`.
- **Redis:** i Coolify, kun internt netværk, med `maxmemory-policy noeviction`
  (krav fra BullMQ) og `appendonly yes`.
- **DNS:** Cloudflare, wildcard `*` → VPS. Domænet er registreret hos Simply.
- **Backups:** Coolify-backup hver nat kl. 3 til R2 `storvify-backups` (EU,
  30 dages lifecycle). Medier i R2 `storvify-media`.
- **Secrets til selve serveren:** Infisical-projektet `Storvify-VPS`.
- **Overvågning:** UptimeRobot.
