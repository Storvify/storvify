<p align="center"><img src="docs/hero.svg" alt="Storvify: speak freely" width="560"></p>

# Storvify

Storvify laver personlige bøger om et menneskes liv. Fortælleren bliver
interviewet med stemmen, AI skriver bogen ud fra svarene, og bogen kan læses
op med fortællerens egen stemme. Bøger købes og gives som gave med et
gavekort.

Storvify er udviklet af Marc og Tobias som vores hovedopgave på PB
Webudvikling, IBA Kolding (december 2026).

Produktet drives af Arzonic ApS.

| Hvor | Adresse |
| --- | --- |
| Landing | https://storvify.dk (dansk) og https://storvify.com (engelsk) |
| Webapp | https://my.storvify.com |
| API | https://api.storvify.com |

## Opbygning

Ét monorepo i TypeScript, styret af pnpm workspaces og Turborepo. Al
forretningslogik går gennem API'et. Landingen og webappen skriver aldrig
direkte til databasen og laver ingen AI-kald.

| Workspace | Hvad den gør |
| --- | --- |
| `apps/web` | Landing i Next.js. Sprog efter domæne, `/g/{code}` til gavekort og `/b/{slug}` til delte bøger |
| `apps/app` | Webappen i React og Vite, hvor fortælleren opretter bogen, bliver interviewet, læser og lytter |
| `apps/admin` | Internt panel i React og Vite til support, gavekort, refusioner og sociale medier |
| `apps/api` | REST API i NestJS og den eneste indgang til forretningslogikken |
| `apps/worker` | NestJS-worker med BullMQ, der skriver bogen med AI og laver lyden |
| `apps/mail` | Cloudflare Worker, der tager imod mails og sender dem videre til API'et |
| `packages/shared` | zod-skemaer, typer, statusser og regler, som både klient og server bruger |
| `packages/db` | Drizzle-skema, migrationer og seed til Supabase Postgres |
| `packages/api-client` | Typet klient og TanStack Query-hooks til API'et |
| `packages/prompts` | Versionerede prompts og bogskabeloner |
| `e2e` | End-to-end-tests med Playwright |

Database og login er Supabase. AI-skrivningen bruger Claude fra Anthropic,
faktatjek bruger Jev fra TypeSafe, stemmen bruger ElevenLabs, og betaling går
gennem Stripe.

## Kom i gang

Kræver Node 22 eller nyere, pnpm og Docker.

```bash
pnpm install
docker compose up -d   # Redis til BullMQ
pnpm dev
```

Uden Redis kan api'en ikke lægge job i kø: bøger bliver ikke skrevet, og et
køb giver en fejl efter 5 sekunder. Har du allerede Redis på `127.0.0.1:6379` (fx Homebrew
eller Memurai på Windows), behøver du ikke Docker.

En betaling bliver først bekræftet, når Stripes webhook når api'en. Lokalt
kræver det, at `stripe listen` kører (kommandoen står i
`docs/DEPLOYMENT.md` under api'ens nøgler). Ellers venter takken efter købet,
til den siger, at det tager længere end normalt.

| App | Adresse |
| --- | --- |
| web | http://localhost:3000 |
| app | http://localhost:5173 |
| admin | http://localhost:5174 |
| api | http://localhost:4000 |

`pnpm dev` skriver adresserne ud, når den starter. Alt kan også åbnes fra en
telefon på samme netværk via maskinens IP (fx http://192.168.1.80:3000).
Browsere giver kun adgang til mikrofonen på https eller localhost, så appen
kører også på https på port 5443 med et selvsigneret certifikat (fx
https://192.168.1.80:5443). Godkend advarslen første gang. Api-kaldene går
gennem `/api` på appens egen adresse. Landingens links til appen går til
port 5173 på samme host; med `pnpm dev:phone` går de til https-adressen.

Links i mails (svar på sager, invitationer, bøger, gavekort) peger på
http://localhost:5173. Skal linket kunne åbnes på telefonen, så start med
`pnpm dev:phone` i stedet. Så peger mails på appens https-adresse på IP'en.

Vil du slippe for advarslen om certifikatet, kan det udstedes af en lokal
udsteder, som dine enheder stoler på: `brew install mkcert`, `mkcert -install`
(én gang) og derefter `pnpm dev:cert`. Kør `pnpm dev:cert` igen, hvis
maskinens IP skifter. På en telefon skal udstederens certifikat (`mkcert
-CAROOT` viser mappen, filen hedder `rootCA.pem`) også installeres og
godkendes.

Web vælger sprog ud fra domænet. Lokalt er standarden dansk, og den engelske
side ligger på http://localhost:3000/en.

## Kommandoer

| Kommando | Hvad den gør |
| --- | --- |
| `pnpm dev` | Starter alt undtagen mobilappen: web, app, admin, api og worker |
| `pnpm dev all` | Starter alt, også mobilappen (Metro) |
| `pnpm dev app` | Starter webappen, api og worker |
| `pnpm dev mobile` | Starter mobilappen (Metro), api og worker |
| `pnpm dev app mobile` | Starter begge apps, api og worker |
| `pnpm dev web admin` | Starter kun de nævnte apps og api. Navnene kan kombineres frit |
| `pnpm test` | Kører unit-tests med Vitest (api, app, mail og shared) |
| `pnpm e2e` | Kører end-to-end-tests med Playwright |
| `pnpm typecheck` | Tjekker typer i hele repoet |
| `pnpm lint` | Kører ESLint |
| `pnpm build` | Bygger alle apps og pakker |
| `pnpm format` | Formaterer koden med Prettier |

## Miljøvariabler

Variablerne er beskrevet og valideret med [Varlock](https://varlock.dev), og
alle værdier ligger i [Infisical](https://eu.infisical.com) (projektet
"Storvify"): miljøet `dev` lokalt og `prod` på serveren. Der står ingen værdier
i filerne i repoet.

- `.env.schema` i roden beskriver alle variabler med type, og om de er
  hemmelige.
- `apps/*/.env.schema` importerer kun de nøgler, den enkelte app bruger. Alt i
  `apps/web`, `apps/app` og `apps/admin` bliver bundlet i klienten, så
  hemmelige nøgler må kun stå i `apps/api` og `apps/worker`.
- Lokalt skal rodens `.env.local` (gitignored) kun have de fire
  bootstrap-nøgler til Infisical:

  ```bash
  INFISICAL_PROJECT_ID=...
  INFISICAL_ENVIRONMENT=dev
  INFISICAL_CLIENT_ID=...
  INFISICAL_CLIENT_SECRET=...
  ```

- En ny variabel tilføjes i `.env.schema` med `=infisical()` og lægges i
  Infisical i både `dev` og `prod`.

I koden læses værdier med `import { ENV } from 'varlock/env'`. Se, hvad en app
får med:

```bash
pnpm --filter @storvify/api exec varlock load
```

## Udrulning

Arbejdet sker på `develop` og kommer til `main` via en pull request. På
pull requests og ved hvert push til `main` kører GitHub Actions lint,
typecheck, build og et tjek af, at Drizzle-skemaet har en migration for hver
ændring. Kun et push til `main` udruller. Hver app har
sin egen workflow, der bygger et image til GitHub Container Registry og beder
Coolify på vores server om at udrulle det, når appens kode er ændret. Admin ligger bag Cloudflare Zero Trust. Detaljer står i
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Dokumentation

| Fil | Indhold |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Apps, pakker og hvem der må tale med hvem |
| [docs/DOMAIN.md](docs/DOMAIN.md) | Statusser, betaling, gavekort og samtykke |
| [docs/BOOK_PIPELINE.md](docs/BOOK_PIPELINE.md) | Interview, story bible, disposition, skrivning og faktatjek |
| [docs/STORY_FLOW.md](docs/STORY_FLOW.md) | Opsætning af en bog, trin og fremskridt |
| [docs/BOOK_FLOWS.md](docs/BOOK_FLOWS.md) | Bogtyper og fortællemetoder |
| [docs/RETENTION.md](docs/RETENTION.md) | Hvilke data vi gemmer, hvor længe, og hvordan de slettes |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Miljøvariabler, Docker, GitHub Actions og Coolify |
| [docs/STYLEGUIDE.md](docs/STYLEGUIDE.md) | Regler for klientkoden |
| [docs/MARKETING.md](docs/MARKETING.md) | Opslag, kampagner og samtykke til markedsføring |
