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
cp .env.example .env
docker compose up -d   # Redis til BullMQ
pnpm dev
```

| App | URL |
| --- | --- |
| web | http://localhost:3000 |
| app | http://localhost:5173 |
| api | http://localhost:4000 |

Web vælger sprog ud fra domænet. Lokalt er standarden dansk; den engelske side ligger på http://localhost:3000/en.
