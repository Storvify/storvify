# Arkitektur

Turborepo + pnpm-monorepo. Én kodebase med delte typer, klar til React Native
senere. Node 22.

## Apps og pakker

| Workspace | Hvad | Domæne |
| --- | --- | --- |
| `apps/web` | Next.js landingpage (SSG, SEO, priser, FAQ). Gave-URL'er `/g/{code}` sendes videre til app. Delte bøger `/b/{slug}` server-renderes for link-preview | storvify.dk (da), storvify.com (en) |
| `apps/app` | React + Vite SPA: onboarding, bibliotek, interview, editor, læser, afspiller | storvify.dk/app, storvify.com/app |
| `apps/api` | NestJS REST API. Eneste indgang til forretningslogik | api.storvify.com |
| `apps/worker` | NestJS worker (BullMQ). AI-skrivning og lyd som jobs | ingen |
| `packages/shared` | zod-skemaer, typer, statusser, kønavne | |
| `packages/db` | Drizzle-skema, migrations og seed. Bruges af api og worker | |
| `packages/api-client` | Typet klient + TanStack Query hooks (web og senere mobil) | |
| `packages/prompts` | Versionerede prompts og bogskabeloner | |

Senere: `apps/admin` (React + Vite; indtil da Supabase Studio + Bull Board) og
`apps/mobile` (Expo).

## Hvem må kalde hvem

- `app` og senere `mobile` → `api` via `packages/api-client`. Aldrig direkte
  skrivning til Supabase-tabeller.
- `web` → `api` kun for offentlige data (delte bøger). Ingen AI-kald, ingen
  forretningslogik.
- `api` → `worker` kun via BullMQ-køer (`packages/shared/src/queues.ts`). api
  er producer, worker er consumer.
- `api` og `worker` → Supabase, Anthropic, TypeSafe (Jev), ElevenLabs, Stripe.
  Kun de to har hemmelige nøgler.
- Apps importerer kun fra `packages/*`, aldrig fra hinanden.

## Stack

- **Web:** Next.js, next-intl med domæne-routing (.dk = da, .com = en),
  hreflang.
- **App:** React, Vite, TanStack Router, TanStack Query, Tailwind + daisyUI,
  i18n fra dag ét (da.json / en.json).
- **API:** NestJS, Drizzle ORM mod Supabase Postgres (`packages/db`),
  zod-validering.
- **Supabase:** Postgres, Auth (Apple / Google / mail og adgangskode / anonym
  til smagsprøven, virker også i Expo), Storage. Projekt "Storvify", ref `cnkgkbljteanknouqfhj`, region
  eu-north-1 (Stockholm). RLS som ekstra lag, men al skrivning går gennem api.
- **Kø:** BullMQ + Redis (Redis i Coolify på VPS'en). Hvert produktionstrin er
  et job, idempotent og genstartbart.
- **Realtime:** SSE fra Nest til streaming af interview og live
  generationsstatus.
- **AI:** Claude Opus 5.5 og Haiku 5.5 til tekst, Jev (TypeSafe) til
  beslutninger, ElevenLabs til stemme og lyd. Fordeling og pipeline →
  `docs/BOOK_PIPELINE.md`.
- **PDF:** Playwright (HTML til PDF) fra samme bog-JSON.
- **Betaling:** Stripe Checkout + Billing.
- **Mail:** Brevo til afsendelse (transaktionel og nyhedsbreve fra subdomæne),
  Cloudflare Email Routing til modtagelse.
- **Lager:** Cloudflare R2 (EU) til medier og backups.
- **Drift:** Coolify på Webdock-VPS. Detaljer → `docs/DEPLOYMENT.md`.
- **Env:** varlock + Infisical. Detaljer → `docs/DEPLOYMENT.md`.

## Teknologivalg, og hvorfor

- **NestJS frem for logik i Next.js:** en bog tager minutter at generere. Det
  passer ikke til serverless-timeouts. Det kræver en proces, der kører hele
  tiden, og en jobkø. Samme API bruges af web og senere mobil.
- **Next.js kun til landing og delte bøger:** SEO og link-preview (Messenger,
  SMS og Facebook kører ikke JavaScript).
- **Vite til appen:** ren SPA bag login, ingen SSR-kompleksitet, statisk
  hosting. Passer til editor og læser med meget state i browseren.
- **TypeScript hele vejen:** vi kalder AI via API og træner ingen egne
  modeller. Ét sprog giver delte typer mellem app, api og mobil.
- **Ikke Rust:** backend-kode er under 0,1 % af ventetiden. Flaskehalsen er
  AI-kald. Fart kommer fra parallelle kapitler, streaming, prompt caching og
  det rigtige modelvalg pr. opgave.
- **Mobil (Expo) senere:** del logik (typer, zod, api-client, hooks), ikke UI.

## Domæner og sprog

- `storvify.dk`: landing på dansk (DKK).
- `storvify.com`: landing på engelsk (EUR/USD). Delte bøger på
  `storvify.com/b/{slug}`.
- `/app` på begge domæner: appen. Traefik sender `/app/*` til `apps/app`, alt
  andet til `apps/web`. Sproget i appen styres af `profiles.locale`, ikke af
  domænet.
- `api.storvify.com`: API.
- `my.storvify.com`, `app.storvify.com` og `storvify.app` redirecter til
  `storvify.dk/app`.

### Hvorfor appen ligger på samme domæne som landingen

Betalingen ligger efter interview og preview, så kunden skal vende tilbage
flere gange, før der kommer penge. Forsiden skal kunne se, at brugeren er
logget ind, og tilbyde "Fortsæt din bog". Login-modalen på landingen skal kunne
logge ind med adgangskode uden overdragelse mellem domæner. Begge dele kræver
samme origin. SEO påvirkes ikke: Next ejer stadig alle offentlige sider, og
`/app` er `noindex`.

Prisen:

- Sessionen ligger i en httpOnly-cookie sat af `apps/api`, aldrig i
  localStorage. Scripts på landingen kan dermed ikke læse den.
- OAuth-redirects, Supabase-redirect-URLs og mail-links sættes op for begge
  domæner. Mails linker til domænet for brugerens `profiles.locale`.
- En session gælder kun på det domæne, brugeren loggede ind på.

Lokalt kører web på `localhost:3000` med dansk som standard og engelsk på
`/en`, fordi der kun er ét domæne.

### i18n-regler

- Ingen hardcoded tekst. Alt i oversættelsesfiler (Next, Vite og senere Expo).
- UI-sprog og bogsprog er adskilt. `books.language` sendes med i AI-prompten.
- Datoer, tal og valuta formateres efter locale.
- Alle mails findes på dansk og engelsk.

## Bogen som data

- Bogen gemmes som struktureret JSON: kapitler, afsnit, sætninger med id.
- Én kilde, der renderes i webreader, app, PDF og lyd.
- Afsnits-id'er kobles til lyd-timestamps, så teksten fremhæves, mens den
  læses op.
