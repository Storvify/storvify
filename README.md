# Storvify

Monorepo (pnpm workspaces + Turborepo).

| Workspace | Beskrivelse |
| --- | --- |
| `apps/web` | Next.js landingpage. storvify.dk (da) / storvify.com (en), `/g/{code}` gave-redirect, `/b/{slug}` delte bøger |
| `apps/app` | React + Vite SPA på my.storvify.com |
| `apps/api` | NestJS REST API, eneste indgang til forretningslogik |
| `apps/worker` | NestJS worker (BullMQ) til AI-skrivning og lyd |
| `packages/shared` | zod-skemaer, typer, statusser, kønavne |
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

Web vælger sprog ud fra domænet. Lokalt er standarden dansk; den engelske side ligger på http://localhost:3000/en.

## Miljøvariabler (Varlock)

Variablerne er beskrevet og valideret med [Varlock](https://varlock.dev):

- `.env.schema` i roden definerer alle fælles variabler med typer, standardværdier og hvad der er hemmeligt.
- `apps/*/.env.schema` importerer kun de nøgler den enkelte app bruger. Alt i `apps/app` bliver bundlet i klienten.
- Lokale værdier og hemmeligheder lægges i `.env.local` i roden (gitignored).
- `.env.production` indeholder ikke-hemmelige production-værdier. Hemmeligheder sættes i hosting-miljøet.

I koden læses værdier med `import { ENV } from 'varlock/env'`. Se hvad en app får med:

```bash
pnpm --filter @storvify/api exec varlock load
```
