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
- I Coolify sættes de samme fire som env vars på api og worker med
  `INFISICAL_ENVIRONMENT=prod`. web og app får dem kun ved build (se nedenfor).
- `pnpm dev` starter også worker, så lydsvar bliver skrevet ned lokalt. Den
  kræver rigtige værdier for alle nøglerne i sin pick-liste under Development,
  ellers afviser varlock den, og turbo stopper hele dev.
- Dev bruger samme Supabase-projekt som prod indtil der er rigtige brugere.
  Lokal Supabase (`supabase start`) kan sættes op senere.
- Derfor kører workerens faste jobs (udgivelse af opslag, gavekortmails,
  retention-sletning, rapporter) kun med `NODE_ENV=production`, som
  Dockerfilen sætter. En dev-worker fjerner planerne fra sin lokale Redis og
  laver kun de jobs, api'en lægger i kø (`apps/worker/src/schedule.ts`).
- Redis i `docker-compose.yml` lytter kun på `127.0.0.1`. Den har intet
  kodeord, og dev-workeren har rigtige nøgler og rammer prod-databasen.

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
  bager værdierne ind ved build. I Docker gives de tre ufarlige nøgler som
  build-args og `INFISICAL_CLIENT_SECRET` som BuildKit-secret
  (`--secret id=INFISICAL_CLIENT_SECRET,env=INFISICAL_CLIENT_SECRET`), så den
  ikke havner i lag-metadata eller GitHub Actions' build-cache.
- turbo kører i strict env mode og skjuler env vars, der ikke er deklareret.
  `globalPassThroughEnv` i `turbo.json` slipper `INFISICAL_*` og
  `_VARLOCK_ENV_KEY` igennem; uden den fejler Docker-buildet med "Project ID
  and environment must be configured", selvom variablerne er sat.
- `@next/env` er overridet til `@varlock/nextjs-integration` i
  `pnpm-workspace.yaml`, og overriden følger altid nyeste version. Når den
  kræver en nyere varlock end resten af repoet, fejler `next build` med
  `Unknown flag`. Hold `varlock` på samme version i roden, alle apps og
  `packages/db`, og bump `@varlock/nextjs-integration` sammen med den.

## GitHub Actions → GHCR → Coolify

Alle fem apps deployes ens: GitHub Actions bygger imaget, pusher til GHCR og
kalder Coolifys deploy-endpoint. Serveren bygger ikke selv, så den ikke løber
tør for RAM under build. Hver app har sit eget workflow med path-filtre, så kun
den app, der er ændret, bygges.

### api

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

Stripe (smagsprøvens betaling): `STRIPE_SECRET_KEY` (begrænset `rk_`-nøgle
med Checkout Sessions: Write, Coupons: Write, PaymentIntents: Write (køb i
mobilappen), Prices: Read og Charges and Refunds: Write), `STRIPE_PRICE_ID` (bogens pris), `STRIPE_WEBHOOK_SECRET` og
`STRIPE_PUBLISHABLE_KEY` (`pk_test_` i Development, `pk_live_` i Production;
webappen og mobilappen bundler den til betalingen) ligger i Infisical under både
Development og Production. Webhooken i Stripe peger på
`https://api.storvify.com/stripe/webhook` med hændelserne
`checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`checkout.session.async_payment_failed` og `checkout.session.expired` (de to
sidste giver reserveret kredit tilbage), `payment_intent.succeeded` og
`payment_intent.canceled` (køb i mobilappen) og refusionerne `refund.created`,
`refund.updated`, `refund.failed` og `charge.refunded` (docs/DOMAIN.md,
"Refusion"). Lokalt sender `stripe listen
--events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,payment_intent.succeeded,payment_intent.canceled,refund.created,refund.updated,refund.failed,charge.refunded
--forward-to localhost:4000/stripe/webhook` hændelserne videre og viser sin
egen `whsec_`, som skal stå i Development. CLI'en skal være logget ind på
Storvify sandbox (`stripe login`).

### worker

`.github/workflows/deploy-worker.yml` kører ved push til `main`, når worker,
shared, prompts, db, lockfilen eller rodens schema ændres. Det bygger
`apps/worker/Dockerfile` (samme stadier som api) og pusher
`ghcr.io/storvify/storvify-worker:latest` og `:<sha>`. Imaget starter
`dist/main.js` via `varlock run` og henter værdier fra Infisical ved opstart
som api. Workeren har ingen HTTP-server, så imaget har ingen healthcheck og
ingen port. Migrationer kører kun i api'en. Imaget er Debian
(`node:22-bookworm-slim`), ikke Alpine, fordi Remotion kræver glibc. Det
installerer ffmpeg, som udklippet af stemmeprøven bruger, og de biblioteker og
den Chrome Headless Shell, som Remotion renderer opslagenes grafik med.
Lokalt kræver udklippet `brew install ffmpeg`; Remotion henter selv sin
browser første gang.

I Coolify er worker en Docker Image-app (`ghcr.io/storvify/storvify-worker`,
tag `latest`) i Storvify / production, sat op som api, men uden domæne, uden
exposed port og med healthcheck slået fra. Env vars er de samme fire
`INFISICAL_*` som på api. Den skal ligge i samme projekt og netværk som Redis.
GitHub-secret: `COOLIFY_WORKER_DEPLOY_WEBHOOK` (deploy-URL'en fra appen).

Opslagene udgives på to profiler. `META_PAGE_ID` og `META_IG_USER_ID` er den
engelske (internationale) side og Instagram-konto, `META_PAGE_ID_DA` og
`META_IG_USER_ID_DA` den danske. Alle fire ligger kun i workerens pick-liste.
Samme `META_SYSTEM_USER_TOKEN` bruges til begge, så System User'en skal have
adgang til begge sider og konti i Business Manager (indhold og indsigt).
Tokenet skal have `instagram_basic`, `instagram_content_publish`,
`instagram_manage_insights`, `instagram_manage_contents` (sletning af
opslag om en bog, hvis samtykke trækkes tilbage), `pages_show_list`,
`pages_read_engagement` og `pages_manage_posts`. Kommentarerne på opslagene
kræver desuden `instagram_manage_comments` (læse og svare på Instagram),
`pages_read_user_content` (læse på Facebook) og `pages_manage_engagement`
(svare på Facebook). Mangler de, logger workeren fejlen pr. opslag, og
fanen Kommentarer i admin forbliver tom.

AI-udkastene til opslag kalder Claude med `ANTHROPIC_API_KEY_MARKETING` (kun
worker), ikke med bøgernes `ANTHROPIC_API_KEY`. Marketing kan så have sin egen
beløbsgrænse i Anthropic Console, og forbruget ses for sig dér. Prisen pr. kald
logges stadig i `ai_usage` (trinnet `social_drafts`, uden bog).

Salg i mobilappen meldes til Google og Apple med fem nøgler, kun i workeren. De
er valgfri i `.env.schema`, så workeren starter uden dem, men mangler de, når et
salg skal meldes, fejler jobbet `store-reports`. Se "Køb i mobilappen".

`BFL_API_KEY` er Black Forest Labs (bfl.ai), betaling efter forbrug; kun
workeren. Den bruges til Flux-redigering af fotos i biblioteket.

### web (storvify.dk og storvify.com)

`.github/workflows/deploy-web.yml` kører ved push til `main`, når web, shared,
lockfilen eller rodens schema ændres. Det bygger `apps/web/Dockerfile` (turbo
prune → install → `next build` med standalone output) og pusher
`ghcr.io/storvify/storvify-web:latest` og `:<sha>`. Imaget kører
`node apps/web/server.js` på port 3000 med healthcheck på `/da`.

Next bager `ENV.*` ind ved build, så workflowet giver Infisical-bootstrap med
som build-args og secret (miljøet `prod`). Standalone-serveren har hverken
varlock-CLI eller `.env`-filer, så `next.config.ts` sætter `freezeIntoBundle`,
når `_VARLOCK_ENV_KEY` er sat: env'en resolves under build og fryses
krypteret ind i serverfilerne. Nøglen (lav én med
`pnpm exec varlock generate-key`) skal være ens ved build (GitHub-secret
`VARLOCK_ENV_KEY_WEB`) og runtime (env var i Coolify). Runtime har derfor
ingen Infisical-adgang; en ny værdi i Infisical kræver et nyt build. Lokalt,
uden nøgle, resolves env ved opstart som før, så `pnpm build` virker uændret.

Én Coolify-app serverer begge domæner. `apps/web/middleware.ts` vælger sprog
ud fra hostnavnet, så der er ingen sprog-konfiguration i Coolify.

### app (my.storvify.com)

`.github/workflows/deploy-app.yml` kører ved push til `main`, når app, shared,
api-client, lockfilen eller rodens schema ændres. Det bygger
`apps/app/Dockerfile` (turbo prune → install → `vite build`) og pusher
`ghcr.io/storvify/storvify-app:latest` og `:<sha>`. Runtime er Caddy
(`apps/app/Caddyfile`), der serverer `dist/` på port 80 med SPA-fallback til
`index.html`, så react-router tager alle stier. Vite bager `ENV.*` ind ved
build, så imaget skal ikke have env vars i Coolify.

### admin (admin.storvify.com)

`.github/workflows/deploy-admin.yml` kører ved push til `main`, når admin,
lockfilen eller rodens schema ændres. Det er en kopi af app: samme
Dockerfile-stadier, Caddy på port 80 og ingen env vars i Coolify. Imaget er
`ghcr.io/storvify/storvify-admin`, og GitHub-secret
`COOLIFY_ADMIN_DEPLOY_WEBHOOK` er deploy-URL'en fra admin-appen i Coolify.
Opsæt den i Coolify som app-kolonnen herunder, med domænet `admin.storvify.com`
(port 80, noindex til). DNS dækkes af wildcard-recorden. Kør derefter
`Deploy Admin` manuelt første gang.

**Admin er altid bag Cloudflare Zero Trust (Access).** Det er permanent, ikke
en midlertidig lås. Access-appen dækker `admin.storvify.com`, og kun vores
egne mails slipper igennem (one-time PIN eller Google). Først derefter kommer
admins eget login (mail og adgangskode) og api'ens rolletjek (`StaffGuard`).
Api'en (`api.storvify.com`) er ikke bag Access, fordi appen også bruger den;
dens `/admin`-ruter er beskyttet af rollen alene. Undtagelsen er Bull Board på
`/admin/queues` (se herunder). Fjernes Access fra admin, er det en fejl.

### Sentry

Fejl fra api, worker, app og mobilappen går til Sentry-organisationen
`storvify` (storvify.sentry.io, data i EU: `ingest.de.sentry.io`) med ét
projekt pr. app: `api`, `worker`, `app` og `mobile`. DSN'erne står i Infisical
som `SENTRY_DSN_API`, `SENTRY_DSN_WORKER`, `SENTRY_DSN_APP` og
`SENTRY_DSN_MOBILE` under både Development og Production.
Et DSN er ikke hemmeligt, men nøglerne er påkrævede, så de skal findes i begge
miljøer, ellers starter appen ikke.

Sentry sender kun i produktion: api og worker, når `NODE_ENV=production` (sat i
Dockerfilen), appen i et Vite-produktionsbuild og mobilappen i release-builds
(`!__DEV__`, `apps/mobile/src/lib/sentry.ts`, uden sessioner til release
health). Opsætningen står ét sted,
`SENTRY_OPTIONS` i `packages/shared/src/sentry.ts`: kun fejl og stacktraces,
ingen bodies, headers, cookies, brugeroplysninger, lokale variabler,
AI-prompts, kødata eller breadcrumbs, og ingen tracing eller replay. Api'en og
workeren starter Sentry i `src/instrument.ts`, som skal importeres først i
`main.ts`. Workerens jobfejl fanges af Sentrys Nest-integration, der pakker
`@Processor`-klasserne ind; hvert mislykket forsøg giver en hændelse.

### PostHog

Analyse går til PostHog i EU: landingen uden cookies, appen kun for brugere
med samtykke 3 (`docs/DOMAIN.md`, "Samtykke"). Projektnøglen og hosten står i
Infisical som `POSTHOG_KEY` (`phc_…`, ikke hemmelig) og `POSTHOG_HOST`
(`https://eu.i.posthog.com`) under både Development og Production. De er
påkrævede, ellers starter web, api og app ikke. Der sendes kun i produktion,
som med Sentry.

- **Landingen** (`apps/web/components/analytics.tsx`) kører PostHog i
  cookiefri tilstand (`cookieless_mode: 'always'`): intet gemmes i browseren,
  og PostHog tæller unikke besøgende ud fra et dagligt hash af IP og browser på
  sin server. Derfor intet samtykkebanner. Den sender kun sidevisninger med
  stien og utm-parametrene, ingen klik, heatmaps eller sessionsoptagelse. Kun
  markedsføringssiderne måles, ikke gave-links (`/g`, `/indlos`, `/redeem`)
  eller delte bøger (`/b`). Cookieless-tilstanden skal være slået til i
  PostHog-projektets indstillinger (Web analytics), ellers afviser PostHog
  hændelserne.

- **Appen** (`apps/app/src/lib/analytics.ts`) starter først PostHog, når
  profilen har samtykket. Den sender sidevisninger, klik (autocapture) med al
  tekst og alle attributter maskeret, heatmaps (klik, musebevægelser og
  scroll) og web vitals. Alle adresser sendes som rutens mønster
  (`/book/:code`), aldrig koder, tokens, query eller henvisninger. Ingen
  sessionsoptagelse og ingen scripts hentet udefra: web vitals bundles med.
  Et nej eller et logud sletter id'et i browseren. Autocapture, heatmaps og
  web vitals er også slået til i PostHog-projektets indstillinger.
- **Besøgende til admin** (`apps/api/src/metrics/visitors.service.ts`): api'en
  tæller sidevisningernes unikke besøgende på de to landingsdomæner med
  PostHogs query-API og genbruger tallet i 10 minutter. En besøgende tæller én
  gang pr. dag, fordi hashet skifter dagligt. Nøglen er
  `POSTHOG_PERSONAL_API_KEY` (`phx_…`, hemmelig, kun i `apps/api` og
  `apps/worker`): en personlig
  API-nøgle med kun `query:read` og `person:write` og kun adgang til
  Storvify-projektet. Den skal
  ligge i Infisical under både Development og Production, ellers starter api'en
  ikke.
- **Besøg pr. opslag** (`packages/shared/src/posthog-query.ts`): samme nøgle.
  Api'en viser besøgende pr. opslag under Statistik → Opslag i admin, og workeren
  giver tallet til Claude med ugens bedste opslag. Et opslags link har
  `utm_content` = opslagets id. Fejler PostHog, vises "–", og udkastene laves
  uden tallet.
- **Sletning af konto** (`apps/worker/src/retention/account-retention.ts`):
  workeren sletter personen og hændelserne med samme nøgle (`person:write`).
  Mangler scopet, bliver ingen lukkede konti slettet; det står i workerens log.
- **Api'en** (`apps/api/src/analytics/`) sender `book_stage_reached` med trin og
  bogtype, når skaberens bog har nået et nyt trin. `books.tracked_stage` husker
  det sidst målte, så hvert trin sendes én gang. Trinnet udregnes, når bogen
  hentes, så et skift, workeren laver, måles ved næste visning. Bøger fra før
  kolonnen sender deres nuværende trin én gang.

### Bull Board (api.storvify.com/admin/queues)

Api'en serverer Bull Board på `/admin/queues` med alle køer fra `QUEUES`. Siden
er en HTML-side uden Supabase-token, så `StaffGuard` kan ikke beskytte den.
Den ligger i stedet bag en Cloudflare Access-app, og api'en tjekker selv
Access-tokenet (`Cf-Access-Jwt-Assertion`) mod teamets nøgler, så en request,
der går uden om Cloudflare, afvises med 401 (`apps/api/src/queues`).

Opsætning (gøres af Marc i Cloudflare Zero Trust):

1. `api.storvify.com` skal være proxied gennem Cloudflare (orange sky), ellers
   når Access ikke requesten.
2. Opret en self-hosted Access-app for `api.storvify.com` med stien
   `admin/queues`, og samme politik som admin (kun vores egne mails).
3. Læg appens Application Audience (AUD) i Infisical som
   `CF_ACCESS_AUD_QUEUES` og teamdomænet (fx
   `https://storvify.cloudflareaccess.com`) som `CF_ACCESS_TEAM_DOMAIN`, under
   både Development og Production.

Lokalt har requests ingen Access-header, så Bull Board svarer 401 i dev.

### Testpersoner gennem Access

Mens appen er låst bag Access-appen "Storvify", kommer testpersoner ind via
politikken "Testpersoner" (Allow, Include → Emails) ved siden af "Arzonic
only", og de logger ind med One-time PIN. Admin har sin egen Access-app med kun "Arzonic
only", så testpersonerne ikke kommer ind dér.

Brug ikke en Zero Trust-liste (Email list): Cloudflare godtog den ikke ved
login (ingen kode, eller afvist efter koden). Politikken skal have mindst én
mail; en pladsholder fra os står altid i den.

Api'en sætter modtageren af et testgavekort i politikken, når det udstedes eller
gensendes til en ny mail, og tager mailen ud, når det annulleres
(`apps/api/src/customers/tester-access.service.ts`). Fejler Cloudflare, gælder
gavekortet stadig, og api'en logger fejlen; så sættes mailen i politikken i hånden.
Nøglerne i Infisical: `CF_ACCOUNT_ID`, `CF_TESTERS_POLICY_ID` og
`CF_API_TOKEN` (kun Account → Zero Trust → Edit). Lokalt læser varlock
nøglerne, når `pnpm dev` starter: genstart den efter en ny nøgle.

### Opsætning af web og app (gøres af Marc, kræver login)

**GitHub-secrets** (`Storvify/storvify` → Settings → Secrets → Actions). Ud over
de eksisterende `COOLIFY_TOKEN` og `COOLIFY_API_DEPLOY_WEBHOOK`:

- `INFISICAL_PROJECT_ID`, `INFISICAL_CLIENT_ID`, `INFISICAL_CLIENT_SECRET`:
  machine identity med læseadgang til miljøet Production i Infisical-projektet
  Storvify. `INFISICAL_ENVIRONMENT=prod` står som literal i workflowet.
- `VARLOCK_ENV_KEY_WEB`: output af `pnpm exec varlock generate-key --plain`.
  Samme værdi sættes som `_VARLOCK_ENV_KEY` på web-appen i Coolify.
- `COOLIFY_WEB_DEPLOY_WEBHOOK` og `COOLIFY_APP_DEPLOY_WEBHOOK`: deploy-URL'en
  fra hver Coolify-app (Webhooks → "Deploy Webhook (with secret)" eller
  `https://server.storvify.com/api/v1/deploy?uuid=<app-uuid>&force=false`).

**Coolify** (https://server.storvify.com, projekt Storvify / production). For
hver app: + New → Docker image (image uden tag, tag `latest`), som api.
Domæner tilføjes ét ad gangen under **Domains** (kun hostnavn, protokol og port
i egne felter); slet det autogenererede sslip.io-domæne, det peger på port 80.

|               | web                                                                  | app                                                      |
| ------------- | -------------------------------------------------------------------- | -------------------------------------------------------- |
| Image         | `ghcr.io/storvify/storvify-web:latest`                               | `ghcr.io/storvify/storvify-app:latest`                   |
| Domæner       | `storvify.dk`, `www.storvify.dk`, `storvify.com`, `www.storvify.com` | `my.storvify.com` (redirect-domæner senere, se nedenfor) |
| Port (domæne) | 3000                                                                 | 80                                                       |
| Ports exposes | 3000                                                                 | 80                                                       |
| Env vars      | `_VARLOCK_ENV_KEY` (samme som GitHub-secret `VARLOCK_ENV_KEY_WEB`)   | ingen                                                    |
| noindex       | fra                                                                  | til                                                      |

Ingen port mappings og ingen deployment commands. Healthcheck slået til
(imagerne har et `HEALTHCHECK`), så Coolify laver rolling update og beholder
den gamle container, hvis den nye ikke bliver sund.

Redirects: Under Domains → Redirects sættes **Redirect type** til Permanent.
www → apex laves med Coolifys indbyggede **www redirect** ("Redirect to
non-www") på hvert domænepar; det kræver, at begge varianter står i listen og
DNS svarer.

**Redirects til my.storvify.com senere.** App er sat op med `my.storvify.com`
alene. `app.storvify.com` og `storvify.app` (zonen ligger endnu ikke i
Cloudflare) er ikke www-redirects, så de kræver Traefik-labels på app under
Advanced → Custom Docker Labels. Når de skal på: tilføj domænerne på app-appen
(https, port 80, ikke indexable; `storvify.app` først når A-records på `@` og
`www` peger på VPS'en med grå sky), og tilføj under Coolifys genererede labels:

```
traefik.http.middlewares.app-canonical.redirectregex.regex=^https?://(app\.storvify\.com|(www\.)?storvify\.app)(.*)
traefik.http.middlewares.app-canonical.redirectregex.replacement=https://my.storvify.com${3}
traefik.http.middlewares.app-canonical.redirectregex.permanent=true
traefik.http.routers.<router-navn>.middlewares=app-canonical
```

Router-navnene står i de genererede labels (`https-N-<uuid>`, ét pr. domæne);
sæt middleware-labelen på hver router, der ikke er `my.storvify.com`. Har en
router allerede `.middlewares=`, tilføjes `app-canonical` komma-separeret dér.
Alternativet er en lille Redirect-ressource i Coolify pr. domæne.

Første deploy: kør `Deploy Web` og `Deploy App` manuelt (workflow_dispatch) i
GitHub Actions, når secrets og Coolify-apps er på plads. Imaget skal findes på
GHCR, før Coolify kan hente det. Serveren er allerede logget ind på GHCR (se
api).

**DNS** (Cloudflare). Wildcard `*` → VPS dækker `my`, `app` og `www` under
storvify.dk og storvify.com. Tilføj eksplicit:

- `storvify.dk` og `storvify.com` apex: A-record → VPS'ens IP (DNS only, ikke
  proxied, så Coolifys Let's Encrypt-udstedelse virker).
- `storvify.app`: først når zonen er flyttet til Cloudflare (se ovenfor).

Når DNS svarer, udsteder Coolify certifikater automatisk ved første request.
Tjek med `curl -I https://www.storvify.dk` (301 til apex), `curl -I
https://my.storvify.com` (200) og `curl https://storvify.com` (engelsk side).

## Mobilappen (apps/mobile)

`apps/mobile` er en Expo-app (iOS og Android, bundle id og application id
`com.storvify.app`, URL-scheme `storvify`). Den bygges med EAS og ikke i
Coolify; der er hverken Dockerfile eller `build`-script, så CI's build-trin
tager den ikke med. Rodens `pnpm dev` starter den heller ikke; det gør
`pnpm dev mobile` (med api og worker) og `pnpm dev all`. CI kører dens lint og typecheck med
`pnpm lint` og `pnpm typecheck`.

- **EAS-profiler** (`apps/mobile/eas.json`): `development` (dev-client,
  intern distribution), `preview` (intern distribution) og `production`
  (autoincrement af buildnummer, til TestFlight, App Store og Google Play).
  Hver profil har sin EAS Update-kanal og sit EAS-miljø med samme navn.
  `requireCommit` er slået til, så et build altid svarer til et commit og
  aldrig får halvfærdige filer med.
- **Workspace-pakkerne** (`packages/shared`, `packages/api-client`) læses fra
  `dist`, som git ignorerer. EAS skal derfor bygge dem med scriptet
  `eas-build-post-install` i `apps/mobile/package.json`; uden det fejler
  bundlingen med "Cannot find module .../shared/dist/index.cjs".
- **EAS-miljøvariabler** (miljøet production): `INFISICAL_PROJECT_ID` og
  `INFISICAL_ENVIRONMENT=prod` som Plain text, `INFISICAL_CLIENT_ID`,
  `INFISICAL_CLIENT_SECRET` og `SENTRY_AUTH_TOKEN` som Secret. Resten henter
  varlock fra Infisical under buildet. Klient-id'et er Secret, fordi EAS CLI
  ellers bruger det lokalt sammen med den lokale nøgle fra `.env.local`, og
  de to skal høre sammen. `SENTRY_AUTH_TOKEN` skal være et organisationstoken
  (begynder med `sntrys_`); et personligt token giver "Invalid token (401)".
- **Pakker i `babel.config.js`** skal være direkte afhængigheder i
  `apps/mobile/package.json` (`babel-preset-expo` og
  `@babel/plugin-transform-react-jsx`, som NativeWind bruger). `npx expo`
  finder dem alligevel gennem `NODE_PATH`, men det gør Xcode ikke. Prøv en
  release-bundle som Xcode gør det, fra `apps/mobile`: `env -u NODE_PATH node
  node_modules/expo/bin/cli export --platform ios --output-dir <mappe>
  --clear`.
- **Nyt build til TestFlight**: commit alt, og kør fra `apps/mobile`
  `npx eas-cli@latest build --platform ios --profile production
  --auto-submit`. Interne testere er i gruppen "Team (Expo)" i App Store
  Connect.
- **EAS Update** (`expo-updates`): OTA-opdateringer af JS-koden med
  `eas update --channel <kanal>`. `runtimeVersion` følger `version` i
  `app.config.ts`, så en opdatering kun rammer builds med samme version. Ny
  native kode (en ny native pakke eller et plugin) kræver et nyt build og et
  bump af `version`.
  En opdatering bygges på din egen maskine, så kør først
  `pnpm --filter "@storvify/mobile^..." build`, og send så fra `apps/mobile`:
  `npx eas-cli@latest update --channel production --environment production
  --clear-cache`. `--environment` giver prod-værdierne i stedet for localhost,
  og `--clear-cache` er nødvendig, fordi Metro ellers kan genbruge filer med
  dev-værdierne indsat.
- **Sentry**: projektet `mobile` (se "Sentry"). Ved EAS-build uploader
  `@sentry/react-native/expo` source maps, og det kræver
  `SENTRY_AUTH_TOKEN` (et org-token fra Sentry) som EAS-miljøvariabel med
  synligheden Secret i alle tre miljøer. Tokenet bundles ikke.
- **Env**: kun offentlige nøgler står i `apps/mobile/.env.schema`
  (`API_URL`, `APP_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
  `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID`, `SENTRY_DSN_MOBILE`,
  `STRIPE_PUBLISHABLE_KEY`, plus Infisical-bootstrap).
  Alt bliver bundlet i appen, så en hemmelig nøgle må aldrig i pick-listen. Babel-pluginet fra `@varlock/expo-integration`
  erstatter `ENV.X` med værdien ved build og afviser hemmelige nøgler.
  `pnpm --filter @storvify/mobile typecheck` kører `varlock codegen` først
  og skriver `env.d.ts` (ignoreret af git).
- **Kryptering (Apples eksportregler)**: appen bruger HTTPS gennem iOS og
  standardalgoritmen AES fra `aes-js` til den gemte session
  (`src/lib/secure-storage.ts`). Til en standardalgoritme uden for iOS kræver
  Apple kun en fransk erklæring, og kun hvis appen udgives i App Store i
  Frankrig ([Apples tabel](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption/)).
  Derfor står `usesNonExemptEncryption` til `false`. Før appen udgives i
  Frankrig, skal `aes-js` skiftes ud med AES fra `expo-crypto` (iOS' egen
  kryptering), eller erklæringen skal uploades. Apple nævner også en årlig
  selvrapport til de amerikanske myndigheder (BIS); om den gælder, er ikke
  afklaret.
- **Redirect efter OAuth**: `storvify://auth`. Den skal stå under Redirect
  URLs i Supabase (Authentication, URL Configuration) før login i appen.
- **Apple**: `usesAppleSignIn` er slået til i `app.config.ts`. Sign in with
  Apple skal være aktiveret på App ID'et `com.storvify.app` i Apple
  Developer, og Apple-udbyderen i Supabase skal have bundle id'et som
  klient-id.
- **EAS-projekt**: `@arzonic.io/storvify` hos Expo. `owner` og
  `EAS_PROJECT_ID` står i `app.config.ts`; `eas init` er ikke nødvendig.
- **Google**: login sker native med id-token. Der er to nøgler:
  `GOOGLE_WEB_CLIENT_ID` (Web-klienten "Storvify Supabase", som web allerede
  bruger) og `GOOGLE_IOS_CLIENT_ID` (en iOS-klient med bundle id
  `com.storvify.app`). Begge id'er står kommasepareret med web først i
  Supabase' Google-udbyder under Client IDs. "Skip nonce checks" er slået til,
  fordi Googles iOS-SDK sætter et nonce, appen ikke kender og derfor ikke kan
  sende med til Supabase. Android kræver en Android-klient (pakke
  `com.storvify.app` og SHA-1 for hver signeringsnøgle: debug, EAS og Play),
  som ikke er oprettet endnu.
- **Kør lokalt**: start `pnpm dev mobile` først (Metro, api, worker og pakkernes `dev:watch`; Metro
  læser `@storvify/shared` fra `dist`, så nye tekster kræver den). Byg derefter
  dev-klienten. `pnpm --filter @storvify/mobile ios` fejler i dag med "No code
  signing certificates are available", indtil et Apple-team (`appleTeamId`) er
  sat. Omvejen: `expo prebuild --platform ios --no-install`, `pod install` i
  `apps/mobile/ios` med `LANG=en_US.UTF-8`, `xcodebuild -workspace
  Storvify.xcworkspace -scheme Storvify -destination id=<simulator-UDID>
  -derivedDataPath <mappe>` og `xcrun simctl install booted
  <mappe>/Build/Products/Debug-iphonesimulator/Storvify.app`. Åbn til sidst
  appen; den henter koden fra Metro.

### Log ind med Apple trækkes tilbage

Når en konto lukkes i iPhone-appen, trækker api'en Apple-login tilbage
(`apps/api/src/profiles/apple-revoke.ts`). Nøglerne skal ligge i Infisical under
både Development og Production, ellers starter api'en ikke:

| Nøgle | Hvor den kommer fra |
| --- | --- |
| `APPLE_TEAM_ID` | Apple Developer, Membership details |
| `APPLE_SIGNIN_KEY_ID` | Apple Developer, Keys, "Storvify Sign in with Apple" |
| `APPLE_SIGNIN_PRIVATE_KEY` | Hele nøglens `.p8`-fil, også linjerne `BEGIN` og `END`. Mangler de, lukkes kontoen, men Apple-login trækkes ikke tilbage, og fejlen står i api'ens log |

### Køb i mobilappen

Reglerne står i `docs/DOMAIN.md`, "Køb i mobilappen". Før det første rigtige
salg skal dette være på plads (gøres af Marc, kræver login):

1. **Stripe, live:** nøglens rettigheder og de to `payment_intent`-hændelser på
   webhooken (se "api"), og MobilePay slået til. Ret nøglen med "Edit", ikke
   "Roll key", som laver en ny.
2. **Apple:** accepter den nyeste Developer Program License Agreement, tilmeld
   Small Business Program, og slå "StoreKit External Purchases or Offers" til
   på App ID'et `com.storvify.app` under Identifiers
   (`com.apple.developer.storekit.custom-purchase-link.allowed-regions`, se
   [Apples EU-side](https://developer.apple.com/support/payment-options-on-the-app-store-in-the-eu/)).
   Landene står i `entitlements` i `app.config.ts`. Uden den kan man ikke købe i en
   udgivet iPhone-app. Nævn Stripe som betalingsudbyder i "Review notes".
3. **Google:** [tilmeld alternativ betaling i EØS](https://support.google.com/googleplay/android-developer/answer/12348241)
   uden brugervalg. Det kræver en organisationskonto.
4. **Nøglerne til meldingen** lægges i Infisical under både Development og
   Production:

   | Nøgle | Hvor den kommer fra |
   | --- | --- |
   | `GOOGLE_PLAY_CLIENT_EMAIL`, `GOOGLE_PLAY_PRIVATE_KEY` | `client_email` og `private_key` i JSON-filen til en servicekonto med retten "Manage orders and subscriptions" i Play Console |
   | `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_KEY_ID`, `APPLE_IAP_PRIVATE_KEY` | App Store Connect, Users and Access, Integrations, In-App Purchase. Den private nøgle er indholdet af `.p8`-filen |

5. **Prøv mod testmiljøerne:** en licenstester i Play Console og en
   sandkassebruger hos Apple. Kvitteringer, der begynder med `SANDBOX`, sendes
   selv til Apples testadresse. Meldingerne sendes kun fra en worker med
   `NODE_ENV=production`.
6. **Butikkernes skemaer om data:** tilføj købshistorik i App Store Connect
   (App Privacy) og Play Console (Datasikkerhed), og følg Stripes vejledning
   for det, deres SDK indsamler.

### Android og Google Play

- **Kør på emulatoren**: Android Studio, SDK (platform 36, NDK 27) og
  emulatoren `Pixel_10_Pro` ligger allerede på Marcs Mac. Gradle kræver
  `JAVA_HOME`; brug Android Studios egen Java ved at tilføje `export
  JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"` i
  `~/.zshrc`. Start `pnpm dev mobile`, og kør så `pnpm --filter
  @storvify/mobile android` (laver `apps/mobile/android`, som git ignorerer,
  og bygger dev-klienten). Første build henter Gradle og afhængigheder, et
  par GB.
- **Byg til Google Play**: commit alt, og kør fra `apps/mobile` `npx
  eas-cli@latest build --platform android --profile production`. Profilen
  laver en AAB, og EAS tæller `versionCode` op. EAS laver selv upload-nøglen
  første gang; Google gemmer den rigtige signeringsnøgle (Play App Signing).
- **Upload med EAS Submit**: `submit.production.android` i `eas.json` sender
  til sporet `internal` som kladde (`releaseStatus: draft`). Google kræver
  kladde, indtil appen er udgivet første gang, og den første AAB skal
  uploades i hånden i Play Console, før API'et virker
  ([Expo](https://docs.expo.dev/submit/android/)). Derefter: `npx
  eas-cli@latest submit --platform android --profile production`, eller
  `--auto-submit` på buildet.

Guide til Play Console (gøres af Marc, kræver login):

1. **Udviklerkonto** på play.google.com/console. Der er et engangsgebyr.
   Vælg type med omtanke, den kan ikke skiftes bagefter:
   - **Personlig**: hurtig at oprette, men nye personlige konti skal lave en
     lukket test med mindst 12 testere, der har været tilmeldt i 14 dage i
     træk, før appen må udgives
     ([Google](https://support.google.com/googleplay/android-developer/answer/14151465)).
     En åben test tæller ikke. Intern test kræver det ikke.
   - **Organisation** (Arzonic): kræver et D-U-N-S-nummer, som er gratis hos
     Dun & Bradstreet, men kan tage op til 30 dage. Navn og adresse skal
     matche betalingsprofilen i Google
     ([Google](https://support.google.com/googleplay/android-developer/answer/13628312)).
     12-tester-kravet gælder ikke for organisationer.
2. **Opret appen**: navn Storvify, standardsprog dansk, app (ikke spil),
   gratis. Pakkenavnet `com.storvify.app` låses af den første AAB.
3. **Intern test** (Test og udgiv, Test, Intern test): lav en testerliste
   med Google-konti (op til 100), upload den første AAB i hånden, og del
   tilmeldingslinket. Testerne installerer fra Play Store uden Googles
   gennemgang.
4. **Google-login på Android**: SHA-1 for appens signeringsnøgle og
   upload-nøgle ligger i Play Console under Beskyttet med Play, Beskyttelse i
   Play Butik, Beskyt appsignaturnøgle, knappen Administrer Play-appsignatur
   (Appintegritet og Appsignering er flyttet dertil). Brug appsigneringsnøglen
   til testere, der henter fra Play. Lav en Android-OAuth-klient i Google Cloud (samme projekt
   som Web-klienten) med pakke `com.storvify.app` for hver SHA-1, også
   debug-nøglen til emulatoren. Uden dem giver Google-login `DEVELOPER_ERROR`.
   Appen bruger stadig kun `GOOGLE_WEB_CLIENT_ID`; der skal ingen ny nøgle i
   Infisical.
5. **Servicekonto til EAS Submit**: opret en servicekonto i Google Cloud,
   lav en JSON-nøgle, og giv kontoen adgang til appen under Brugere og
   tilladelser i Play Console. Upload nøglen til EAS (`npx eas-cli@latest
   credentials`, Android, production, Google Service Account) i stedet for
   at lægge den i repoet. Den er en hemmelighed.
6. **Før udgivelse** (Overvåg og forbedr, Appindhold) skal alt dette være
   udfyldt, ellers kan der ikke udgives:
   - **Privatlivspolitik**: et offentligt link, fx privatlivssiden på
     storvify.dk.
   - **Datasikkerhed** (dataformularen): hvilke data appen indsamler og
     deler (konto, navn, mail, lydoptagelser, stemmeprøve, bogtekst,
     fødselsdato, købshistorik, Sentry-fejl), og at de krypteres under overførsel.
     Tredjeparter, der får data, står i `docs/RETENTION.md`.
   - **Sletning af konto**: når man kan oprette en konto, kræver Google både
     en vej i appen og et weblink, hvor man kan bede om at få kontoen og
     dens data slettet
     ([Google](https://support.google.com/googleplay/android-developer/answer/13327111)).
     Linket skal også stå i dataformularen: `https://storvify.dk/slet-konto`
     (engelsk: `https://storvify.com/delete-account`). Siden skal kunne åbnes
     uden Zero Trust, når Google gennemgår appen.
   - **Indholdsvurdering**: IARC-spørgeskemaet.
   - **Målgruppe**: aldersgrupperne fra `MIN_AGE` (15 år) og op, ikke børn.
   - **Forgrundstjenester**: appen bruger `mediaPlayback` (afspilleren) og
     `microphone` (interviewet optager videre i baggrunden). Hver type skal
     erklæres med et link til en kort video, der viser, at brugeren selv
     starter afspilningen eller optagelsen
     ([Google](https://support.google.com/googleplay/android-developer/answer/13392821)).
   - Desuden annoncer (nej), offentlig app-adgang (en testkonto til Googles
     gennemgang) og butiksopslag (ikon 512x512, featuregrafik 1024x500,
     mindst to skærmbilleder).
7. **Mål-API**: nye apps og opdateringer skal fra 31. august 2026 sigte mod
   Android 16 (API 36) eller nyere
   ([Google](https://developer.android.com/google/play/requirements/target-sdk)).
   Expo SDK 58 gør det allerede.

## mail (Cloudflare Email Worker)

`apps/mail` deployes ikke til Coolify, men til Cloudflare med Workers
Builds fra `main`. Workeren hedder stadig `inbound-mail` i Cloudflare
(`name` i `wrangler.jsonc`), så Email Routing peger på den samme:

- Root directory: `apps/mail`
- Build-variabel: `SKIP_DEPENDENCY_INSTALL=1`
- Build-kommando: `cd ../.. && pnpm install --frozen-lockfile --filter
  "@storvify/mail..."`
- Deploy-kommando: `npx wrangler deploy`
- Build watch paths: `apps/mail/*`

Installationen køres selv fra roden, fordi lockfilen ligger dér, og
`@storvify/shared` er en `workspace:*`-afhængighed, som npm ikke kan installere.
Cloudflare dokumenterer ikke, om deres automatiske installation finder en
lockfil over root directory. pnpm-versionen kommer fra `packageManager` i rodens
`package.json`. Email Routing sender `support@storvify.com` (med
subaddressing, så også `support+<token>@`, som mails sendt før 19/11 har som
reply-adresse) til Workeren, som POST'er mailen
til `https://api.storvify.com/inbound-mail`.

- **Secret:** `INBOUND_MAIL_SECRET` ligger som Worker-secret i Cloudflare
  (`npx wrangler secret put INBOUND_MAIL_SECRET`), med samme værdi som
  Production i Infisical. Skiftes den i Infisical, skal den også skiftes her.
  Den står aldrig i en fil.
- **Når api'en er nede:** mailen gemmes i Workers KV (`inbound-mail-pending`,
  binding `PENDING_MAIL`), og en Cron Trigger hvert 5. minut sender den igen.
  Et 4xx-svar (forkert secret eller body) logges og sendes ikke igen.
- **Falsk afsender:** afsenderadressen kan forfalskes. Workeren sætter
  `senderVerified`, når det første `Authentication-Results`-felt er
  Cloudflares (`mx.cloudflare.net`) med `dmarc=pass`, og From-headeren er
  konvoluttens adresse (`apps/mail/src/to-body.ts`). Kun en bekræftet
  afsender lander i sin seneste åbne sag og bliver koblet til en konto, så
  sagen vises i appen under Hjælp. En ubekræftet mail bliver en ny sag uden
  konto. Svar via reply-adressen eller In-Reply-To finder stadig tråden.
  En testmail via `curl` lokalt har ikke Cloudflares felt og er derfor ubekræftet.
- **Lokalt:** `pnpm --filter @storvify/mail dev` kører Workeren i
  Miniflare uden Cloudflare-konto. Læg Development-værdien af
  `INBOUND_MAIL_SECRET` og `API_URL=http://localhost:4000` i
  `apps/mail/.dev.vars` (gitignored). En mail testes med `curl -X POST
  "http://localhost:8787/cdn-cgi/handler/email?from=a%40example.com&to=support%2Babc123abc123%40storvify.com"
  --data-binary @mail.eml`, og cron'en med
  `http://localhost:8787/cdn-cgi/handler/scheduled`.

## Server

- **VPS:** Webdock `storvify`, Ubuntu 24.04, 2 vCPU / 6 GB / 60 GB.
- **SSH:** `ssh storvify` (bruger `deploy`, sudo kræver password).
- **Coolify:** https://server.storvify.com. Port 8000/6001/6002/8080 er
  blokeret udefra af `coolify-port-guard.service`.
- **Proxy-timeout:** Coolifys Traefik afbryder som standard en request, der
  ikke er læst færdig efter 60 sekunder, med 502. Et langt lydsvar (op til
  ca. 25 MB) tager længere tid at sende fra en telefon på mobilnet, så
  timeouten er hævet i Coolify under Servers → localhost → Proxy →
  Configuration, i `command` (og proxyen genstartet):
  `--entrypoints.https.transport.respondingTimeouts.readTimeout=10m` og
  samme for `http`. Forsvinder linjerne (fx når Coolify nulstiller
  proxyen), fejler lange indtalinger igen.
- **Redis:** i Coolify, kun internt netværk, med `maxmemory-policy noeviction`
  (krav fra BullMQ) og `appendonly yes`.
- **DNS:** Cloudflare, wildcard `*` → VPS. Domænet er registreret hos Simply.
- **Backups:** Coolify-backup hver nat kl. 3 til R2 `storvify-backups` (EU,
  30 dages lifecycle). Filer ligger i Supabase Storage, ikke i R2.
- **Secrets til selve serveren:** Infisical-projektet `Storvify-VPS`.
- **Overvågning:** UptimeRobot.
