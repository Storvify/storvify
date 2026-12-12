# Arkitektur

Turborepo + pnpm-monorepo. Én kodebase med delte typer, klar til React Native
senere. Node 22.

## Apps og pakker

| Workspace | Hvad | Domæne |
| --- | --- | --- |
| `apps/web` | Next.js landingpage (SSG, SEO, priser, FAQ). Gave-URL'er `/g/{code}` sendes videre til app. Delte bøger `/b/{slug}` skal server-renderes for link-preview (ikke bygget endnu) | storvify.dk (da), storvify.com (en) |
| `apps/app` | React + Vite SPA: onboarding, bibliotek, interview, editor, læser, afspiller | my.storvify.com |
| `apps/api` | NestJS REST API. Eneste indgang til forretningslogik | api.storvify.com |
| `apps/worker` | NestJS worker (BullMQ). AI-skrivning og lyd som jobs | ingen |
| `apps/admin` | React + Vite SPA til os selv: besøgende, signups og betalende kunder | admin.storvify.com |
| `apps/mail` | Cloudflare Email Worker: mails til support@storvify.com → `POST /inbound-mail` i api'en. Afhænger kun af `@storvify/shared` (typen `InboundMail`) | ingen (Cloudflare) |
| `apps/mobile` | Expo-app (iOS og Android): login og bibliotek. Deler tekster, tokens og api-client med `apps/app`, ikke UI | App Store og Google Play |
| `packages/shared` | zod-skemaer, typer, statusser, kønavne, tekster til app og mobil (`i18n/app.*.json`) | |
| `packages/db` | Drizzle-skema, migrations og seed. Bruges af api og worker | |
| `packages/api-client` | Typet klient + TanStack Query hooks. Bruges af `app` og `admin` (og mobil), ikke af `web` | |
| `packages/prompts` | Versionerede prompts og bogskabeloner | |
| `e2e` | Playwright-røgtest mod det lokale dev-setup (`pnpm e2e`). Kun læsning, da dev og prod deler database. Læser `packages/shared/src/i18n/app.da.json`, så teksterne ikke står to steder | |

Indtil admin kan mere end overblikket, bruges
Supabase Studio og Bull Board til drift.

## Hvem må kalde hvem

- `app`, `admin` og `mobile` → `api` via `packages/api-client`. Aldrig direkte
  skrivning til Supabase-tabeller.
- `web` → `api` kun for offentlige data (delte bøger). Ingen AI-kald, ingen
  forretningslogik.
- `api` → `worker` kun via BullMQ-køer (`packages/shared/src/queues.ts`). api
  er producer, worker er consumer.
- `api` og `worker` → Supabase, Anthropic, TypeSafe (Jev), ElevenLabs, Stripe.
  Kun de to har hemmelige nøgler.
- `mail` → `api` kun via `POST /inbound-mail` med `INBOUND_MAIL_SECRET`.
  Workeren gemmer intet selv, ud over mails der venter på, at api'en svarer.
- Apps importerer kun fra `packages/*`, aldrig fra hinanden.

## Stack

- **Web:** Next.js med egne tekster i `lib/content.ts` og domæne-routing i
  `middleware.ts` (.dk = da, .com = en), hreflang.
- **App:** React, Vite, React Router, TanStack Query, Tailwind + daisyUI,
  i18n fra dag ét (`packages/shared/src/i18n/app.da.json` / `app.en.json`).
- **Mobil:** Expo SDK 58, Expo Router, NativeWind 4.2 (Tailwind 3), Supabase Auth
  med Apple via id-token (Google kommer), EAS Build.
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
- **Lager:** Supabase Storage til alle filer (lyd, stemmeprøver, billeder,
  vedhæftninger). Cloudflare R2 (EU) kun til backups. Bogens lyd skal
  flyttes til R2 (#149).
- **Drift:** Coolify på Webdock-VPS. Detaljer → `docs/DEPLOYMENT.md`.
- **Env:** varlock + Infisical. Detaljer → `docs/DEPLOYMENT.md`.

## Teknologivalg, og hvorfor

- **NestJS frem for logik i Next.js:** en bog tager minutter at generere. Det
  passer ikke til serverless-timeouts. Det kræver en proces, der kører hele
  tiden, og en jobkø. Samme API bruges af web og mobil.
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
- `storvify.com`: landing på engelsk, med priser i DKK indtil videre. Delte
  bøger skal ligge på `storvify.com/b/{slug}` (ikke bygget endnu).
- `my.storvify.com`: appen (`apps/app`). Login, smagsprøve, story flow og
  indløsning af gave. Sproget i appen styres af `profiles.locale`, ikke af
  domænet.
- `api.storvify.com`: API.
- `admin.storvify.com`: admin (`apps/admin`), noindex.
- `app.storvify.com` og `storvify.app` redirecter til `my.storvify.com`.

### Hvorfor appen ligger på sit eget subdomæne

Landingen er marketing, appen er produktet. Login findes kun på
`my.storvify.com`, så landingen har ingen sider med login, og et script på
landingen kan ikke nå brugerens session. OAuth-redirects, Supabase-redirect-URLs
og Universal Links til mobilappen sættes op for ét domæne. "Log ind" og "Start
din bog" på landingen er almindelige links til `my.storvify.com`, som selv
sender brugeren videre til der, hvor de slap.

Begge landingsdomæner serveres af én Next-deploy (`apps/web`), hvor hostnavnet
afgør sproget. Ikke to builds. Lokalt kører web på `localhost:3000` med dansk
som standard og engelsk på `/en`, fordi der kun er ét domæne.

### i18n-regler

- Ingen hardcoded tekst. Alt i oversættelsesfiler (Next, Vite og Expo).
- UI-sprog og bogsprog er adskilt. `books.language` sendes med i AI-prompten.
- Datoer, tal og valuta formateres efter locale.
- Alle mails findes på dansk og engelsk.
- Appens tekster ligger i `packages/shared/src/i18n/app.da.json` og `app.en.json`, som `apps/app` og `apps/mobile` begge læser.

## Flow i appen

En ny bog i `apps/app` starter i denne rækkefølge:

1. **Sådan virker det.** En modal med 3 korte trin, der viser hvordan man
   bliver interviewet, og hvad der sker bagefter. Kan springes over.
2. **Vælg bogtype.** Brugeren vælger, hvad bogen mest skal handle om. Valget
   styrer interviewets skabelon og dermed emnelisten
   (`docs/BOOK_PIPELINE.md`). Typerne nu: Ét kapitel af livet, Livshistorie
   og Brev til fremtiden. Kærlighedshistorie, godnathistorie og mindebog
   kommer senere (`docs/STORY_FLOW.md`).
3. **Story flow.** Interviewet begynder.

Flowet bliver forskelligt efter bogtype og fortællemetode. Forslaget til,
hvordan det styres ét sted, står i `docs/BOOK_FLOWS.md`.

## Admin og statistik

`apps/admin` viser besøgende, signups, betalende kunder og konvertering, og
under Analytics bøger, køb og gavekort. Admin har også spørgsmålsbanken
(docs/BOOK_PIPELINE.md), Brugere med fanerne Brugere og Gavekort, og Log
(#86, `apps/api/src/customers`): find en bruger, se køb, bøger, gaver og
sager, og udsted, gensend eller annullér gavekort. Gavekortets mails ligger i
`@storvify/shared` (`gift-mail.ts`), så admin kan vise mailen, og workeren
sender den. Kundens mail og login hentes fra
`auth.users` i api'en. Interviewsvar og bogtekst vises aldrig.

Admin ligger altid bag Cloudflare Zero Trust (docs/DEPLOYMENT.md). Login i
admin er mail og adgangskode, ikke Google. Kun brugere med en rolle
kommer ind; andre logges ud igen. Api'en tjekker rollen igen:
`app_metadata.role` i Supabase-tokenet (`StaffGuard`), og rollerne er
`superadmin`, `admin` og `developer` (`StaffRoleSchema` i `@storvify/shared`).
`superadmin` kan det samme som `admin` og godkender desuden refusioner
(`canApproveRefunds`, docs/DOMAIN.md, "Refusion").
Kun serveren og Supabase-dashboardet kan sætte `app_metadata`, så en bruger
kan ikke give sig selv rollen. En ny rolle får man ved at sætte den i
dashboardet (Authentication → Users) eller med SQL på `auth.users`, og den
gælder fra næste login. Adgangskoden sættes med "Glemt adgangskode" i appen,
fordi admin og app deler Supabase-brugere.

- **Besøgende:** PostHog, som tæller landingen uden cookies
  (docs/DEPLOYMENT.md, "PostHog"). `apps/api` henter tallet med en hemmelig
  API-nøgle (`VisitorsService`) og giver det videre til admin. Svarer PostHog
  ikke, viser overblikket en streg.
- **Signups, betalende kunder, bøger og køb:** fra databasen (profiler, bøger,
  betalte ordrer og gavekort) via `GET /admin/metrics` og
  `GET /admin/metrics/analytics` i `apps/api` (`MetricsService`).

## Bogen som data

- Bogen gemmes som struktureret JSON: kapitler, afsnit, sætninger med id.
- Én kilde, der renderes i webreader, app, PDF og lyd.
- Afsnits-id'er kobles til lyd-timestamps, så teksten fremhæves, mens den
  læses op.
