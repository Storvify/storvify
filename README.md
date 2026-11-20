<p align="center"><img src="docs/hero.svg" alt="Storvify: speak freely" width="560"></p>

# Storvify

Monorepo (pnpm workspaces + Turborepo).

| Workspace | Beskrivelse |
| --- | --- |
| `apps/web` | Next.js landingpage. storvify.dk (da) / storvify.com (en), `/g/{code}` gave-redirect, `/b/{slug}` delte bøger |
| `apps/app` | React + Vite SPA på my.storvify.com |
| `apps/api` | NestJS REST API, eneste indgang til forretningslogik |
| `apps/worker` | NestJS worker (BullMQ) til AI-skrivning og lyd |
| `packages/shared` | zod-skemaer, typer, statusser, kønavne |
| `packages/db` | Drizzle-skema, migrations og seed (Supabase Postgres) |
| `packages/api-client` | Typet klient + TanStack Query hooks |
| `packages/prompts` | Versionerede prompts og bogskabeloner |

Kommer senere: `apps/admin` (indtil da Supabase Studio + Bull Board) og `apps/mobile` (Expo).

## Kom i gang

```bash
pnpm install
docker compose up -d   # Redis til BullMQ
pnpm dev
```

| App | URL |
| --- | --- |
| web | http://localhost:3000 |
| app | http://localhost:5173 |
| api | http://localhost:4000 |

Alt kan også åbnes fra en telefon på samme netværk via maskinens IP (fx
http://192.168.1.80:3000). `pnpm dev` skriver adresserne ud, når den starter.
Browsere giver kun adgang til mikrofonen på https eller localhost, så appen
kører også på https på port 5443 med et selvsigneret certifikat til telefonen
(fx https://192.168.1.80:5443). Godkend advarslen første gang. Api-kaldene går
gennem `/api` på appens egen adresse.

Links i mails (svar på sager, invitationer, bøger, gavebeviser) peger på
http://localhost:5173, så de åbner i den browser, du er logget ind i. Skal
linket kunne åbnes på telefonen, så start med `pnpm dev:phone` i stedet. Så
peger mails på appens https-adresse på IP'en (fx https://192.168.1.80:5443).
I produktion er det https://my.storvify.com.

Vil du slippe for advarslen, kan certifikatet udstedes af en lokal udsteder,
som dine enheder stoler på: `brew install mkcert`, `mkcert -install` (én gang)
og derefter `pnpm dev:cert`. Kør `pnpm dev:cert` igen, hvis maskinens IP
skifter. På en telefon skal udstederens certifikat (`mkcert -CAROOT` viser
mappen, filen hedder `rootCA.pem`) også installeres og godkendes.

Web vælger sprog ud fra domænet. Lokalt er standarden dansk; den engelske side ligger på http://localhost:3000/en.

## Miljøvariabler (Varlock)

Variablerne er beskrevet og valideret med [Varlock](https://varlock.dev), og alle værdier ligger i [Infisical](https://eu.infisical.com) (projektet "Storvify"): miljøet `dev` lokalt og `prod` på serveren.

- `.env.schema` i roden definerer alle variabler med typer og hvad der er hemmeligt. Den har ingen værdier.
- `apps/*/.env.schema` importerer kun de nøgler den enkelte app bruger. Alt i `apps/app` bliver bundlet i klienten.
- Lokalt skal rodens `.env.local` (gitignored) kun have de fire bootstrap-nøgler til Infisical:

  ```bash
  INFISICAL_PROJECT_ID=...
  INFISICAL_ENVIRONMENT=dev
  INFISICAL_CLIENT_ID=...
  INFISICAL_CLIENT_SECRET=...
  ```

- I Coolify sættes de samme fire som env vars på hver app, med `INFISICAL_ENVIRONMENT=prod`.
- En ny variabel tilføjes i `.env.schema` med `=infisical()` og lægges i Infisical i både `dev` og `prod`.

I koden læses værdier med `import { ENV } from 'varlock/env'`. Se hvad en app får med:

```bash
pnpm --filter @storvify/api exec varlock load
```
