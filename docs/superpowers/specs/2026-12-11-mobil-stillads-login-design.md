# Mobilappen, første bid: stillads, login og komponentbibliotek

Spec, 11. dec. 2026. Første bid af M8 (#32). Dækker det meste af #27 og den
del af #34, som login og bibliotek har brug for. Bygger på
`docs/ARCHITECTURE.md` (del logik, ikke UI) og designsystemet "Storvify -
Designsystem" (artefakt på claude.ai, `project/tokens.json` og
komponentkortene).

## Mål

`apps/mobile` kører på iOS og Android, og man kan logge ind med samme
Supabase-konto som på web og se sit bibliotek. Bidden skal bevise hele kæden:
Metro med pnpm-workspacet, env fra Infisical, login, api'en via
`@storvify/api-client`, delte tekster og et komponentbibliotek bygget efter
designsystemet. Den bygger ingen features ud over login og bibliotek.

**Færdig når:** en development build i iOS-simulatoren og på en Android-
emulator logger ind med mail, Apple og Google, viser egne bøger og kan logge
ud. `apps/app` virker uændret med teksterne flyttet.

## Beslutninger

| Spørgsmål | Valg |
|---|---|
| Hvad er første bid? | Stillads + login + bibliotek. Interview, optagelse, push og universal links kommer i senere bidder (#36, #38). |
| Loginmetoder | Mail og adgangskode, Apple og Google. Apple- og Google-kontiene (#33) er klar. |
| Oprettelse med mail | Ikke med. Apple og Google opretter selv kontoen. Oprettelse med mail og kode kommer i næste bid. |
| Tekster | Appens `da.json`/`en.json` flyttes til `packages/shared` og deles af `apps/app` og `apps/mobile`. |
| Styling | NativeWind 4.2 (stabil, Tailwind 3 i mobilen). `apps/app` bliver på Tailwind 4. |
| Komponentbibliotek | I `apps/mobile/src/components/ui`, bygget efter designsystemet. Vokser med skærmene: kun det, login og bibliotek bruger, laves nu. Ikke delt med web. |
| Tokens | `packages/shared/src/tokens.ts`, spejlet fra designsystemets `tokens.json`. |
| Ikoner | `lucide-react-native` med streg 1.8 gennem mobilens `icons.tsx`. `react-icons` virker ikke i React Native. |
| Tema | Lyst og mørkt følger telefonens indstilling. Valg i appen og høj kontrast kommer senere. |
| EAS Update og Sentry | Ikke med. De kommer med første TestFlight-build; #27 holdes åben til da. |

## Struktur

```
packages/shared/src/
  i18n/app.da.json      flyttet fra apps/app/src/i18n/da.json
  i18n/app.en.json      flyttet fra apps/app/src/i18n/en.json
  app-text.ts           AppTextKey, appMessages og translate()
  book-card.ts          bookCardSubtitle(), flyttet fra apps/app's bibliotek
  tokens.ts             farver pr. tema, fonte, radius, afstand

apps/mobile/
  app.config.ts         bundle id, scheme storvify, plugins
  eas.json              development, preview, production
  .env.schema           kun offentlige nøgler
  tailwind.config.js    læser tokens fra @storvify/shared
  src/app/              Expo Router
    _layout.tsx         fonte, tema, QueryClient, i18n, session
    (auth)/login.tsx
    (app)/index.tsx     biblioteket
    dev/komponenter.tsx kun i development builds
  src/components/ui/    komponentbiblioteket
  src/components/icons.tsx
  src/lib/supabase.ts   klient med sessionen gemt på enheden
  src/lib/api.ts        createApiClient med getToken fra sessionen
  src/i18n/i18n.tsx     provider: telefonens sprog, så profiles.locale
```

## Tekster (del af #34)

- `apps/app/src/i18n/da.json` og `en.json` flyttes uændret til
  `packages/shared/src/i18n/app.da.json` og `app.en.json`.
- `packages/shared/src/app-text.ts` eksporterer typen `AppTextKey`
  (`keyof` den danske fil), `appMessages: Record<Locale, Record<AppTextKey,
  string>>` og `translate(messages, key, vars)`, som erstatter `{navn}` i
  teksten og giver en tom streng for en variabel, der ikke er sendt med,
  præcis som `t()` i `apps/app` gør i dag. Typecheck fanger stadig en
  nøgle, der mangler i `en`.
- `apps/app/src/i18n/i18n.tsx` beholder sin provider og sin logik for
  startsproget (`?lang=`, localStorage, browseren), men henter teksterne og
  `translate` fra `@storvify/shared`. `Key` bliver et alias for
  `AppTextKey`, så resten af appen ikke ændres.
- `e2e/tests/public.spec.ts` og `signed-in.spec.ts` læser i dag appens
  `da.json` og skal pege på den nye sti.
- Mobilens provider vælger sproget sådan: før login telefonens sprog
  (`expo-localization`, `da` ellers `en`), efter login `profiles.locale`.

## Tokens

`packages/shared/src/tokens.ts` er designsystemets `tokens.json` som
TypeScript:

- `colors.light` og `colors.dark` med rollerne `base100`, `base200`,
  `base300`, `baseContent`, `primary`, `primaryContent`, `secondary`,
  `secondaryContent`, `accent`, `accentContent`, `neutral`,
  `neutralContent`, `error`, `errorContent`, `overlay` og `fieldBorder`.
- `fonts`: `display` (Nunito 700) og `sans` (DM Sans 400, 500, 700).
- `radius`: `selector` 16, `field` 32, `input` 12, `box` 24, `swatch` 18.
- `space`: 4, 8, 12, 16, 24, 32, 48, 72, 96.
- `text`: h1, h2, h3, lead, body, bodySm og label med størrelse, linjehøjde,
  vægt og sporing fra `tokens.json`.

Mobilens `tailwind.config.js` bygger farverne som CSS-variabler pr. tema
(NativeWinds `vars()`), så `bg-base-100`, `text-primary` osv. skifter med
temaet. Klassenavnene er de samme som daisyUI-rollerne i `apps/app`, så
koden ligner hinanden.

**Kendt dobbelthed:** `apps/app/src/index.css` beholder sine egne
hex-værdier, fordi Tailwind 4-CSS ikke kan importere TypeScript. Ændres en
farve, rettes den i designsystemet, `tokens.ts` og `index.css`. Det er ikke
løst i den her bid.

## Komponentbiblioteket

Hver komponent følger sit kort i designsystemet og reglerne i
`docs/STYLEGUIDE.md`. Ingen tekst i komponenterne; den kommer ind som props
fra skærmen, der henter den med `t()`.

| Komponent | Indhold |
|---|---|
| `Text` | Varianter `h1` (Nunito 700), `h2`, `h3`, `lead`, `body` (18px/1.6, standard), `bodySm`, `label` (13px, versaler, 0.12em). `muted` giver 72 % opacitet. Aldrig løbende tekst under 16px. |
| `Button` | `primary`, `soft` (`bg-base-200`), `ghost`, `error`. Altid pille (`radius-field`), aldrig kant. `loading` viser en spinner og spærrer knappen. Ikon valgfrit (16-20px). Mindst 44pt høj. |
| `Field` | Label, input med 12px hjørner og kanten `fieldBorder`, mindst 16px tekst, fejltekst i `error` under feltet. Varianter til mail og adgangskode (tastatur, autofyld). |
| `Alert` | Kun `error`: blød flade, rød kant, i kolonnens fulde bredde. |
| `Loading` | Spinner i `primary` og en valgfri tekst. |
| `BookCard` | Bogens titel og undertekst, som på bibliotekssiden i `apps/app`. Underteksten kommer fra `bookCardSubtitle()`, som flyttes fra `apps/app/src/pages/library/library.tsx` til `packages/shared`, så reglen kun står ét sted. Hele kortet kan trykkes. Ingen skygge. |
| `EmptyState` | Overskrift, tekst og én handling. Bruges, når biblioteket er tomt. |
| `Logo` | PNG-logoerne (lys og bordeaux) efter tema. Logoerne findes kun som PNG. |
| `Icon` | Navne fra `icons.tsx`, Lucide med streg 1.8, farvet med tekstfarven. |

`dev/komponenter.tsx` viser alle komponenter i begge temaer, så de kan
tjekkes mod designsystemet. Ruten findes kun, når `__DEV__` er sand.

## Login

- `src/lib/supabase.ts` opretter klienten med `SUPABASE_URL` og
  `SUPABASE_PUBLISHABLE_KEY`, med sessionen gemt krypteret på enheden efter
  Supabases Expo-guide, `autoRefreshToken` slået til, mens appen er i
  forgrunden, og `detectSessionInUrl: false`.
- **Mail og adgangskode:** `signInWithPassword`. Samme fejltekster som web
  (`login.errorCredentials`, `login.errorGeneric`). "Glemt adgangskode"
  åbner `my.storvify.com` i browseren.
- **Apple på iOS:** `expo-apple-authentication` giver et id-token med et
  nonce, som sendes til `signInWithIdToken({ provider: 'apple' })`. Knappen
  er Apples egen (krav i App Store).
- **Apple på Android:** `signInWithOAuth({ provider: 'apple' })` i
  browseren (`expo-web-browser`) med redirect til `storvify://auth`, hvor
  koden byttes til en session.
- **Google:** `@react-native-google-signin/google-signin` med web-klientens
  id, og id-tokenet sendes til `signInWithIdToken({ provider: 'google' })`.
- Efter login hentes profilen og bøgerne via `@storvify/api-client`. Ingen
  direkte læsning eller skrivning i Supabase-tabeller.
- Log ud: `supabase.auth.signOut()`, QueryClient ryddes, tilbage til login.

**Opsætning uden for koden** (ingen af dem er gjort endnu):

- Bundle id og application id `com.storvify.app` i App Store Connect og
  Google Play Console.
- "Sign in with Apple" slået til for app-id'et.
- Google Cloud: OAuth-klienter til iOS og Android (med SHA-1 fra EAS'
  signeringsnøgle) ved siden af den eksisterende web-klient.
- Supabase: bundle id'et i Apple-providerens Client IDs, iOS- og
  Android-klienternes id'er i Google-providerens Client IDs, og
  `storvify://auth` i Redirect URLs.

## Skærme

1. **Splash:** mens fonte og session indlæses (`expo-splash-screen`).
2. **Login:** logo, `login.title`, `login.lead`, Apple, Google, "eller",
   mail og adgangskode, Log ind, Glemt adgangskode. Fejl vises i `Alert`
   eller under feltet.
3. **Bibliotek:** egne bøger som `BookCard` i en liste, `EmptyState` når der
   ingen er, og en knap til at logge ud. Et tryk på en bog gør intet endnu,
   ud over at vise, at den kan trykkes.

## Env

`apps/mobile/.env.schema` importerer fra rodens schema med `pick`:
`INFISICAL_*`-bootstrapnøglerne, `API_URL`, `APP_URL` (til "Glemt
adgangskode" og den tomme tilstand), `SUPABASE_URL`,
`SUPABASE_PUBLISHABLE_KEY`, og de nye `GOOGLE_IOS_CLIENT_ID` og
`GOOGLE_WEB_CLIENT_ID` (offentlige id'er, ikke hemmeligheder). Værdierne
kommer ind gennem varlocks Expo-plugin (`@varlock/expo-integration`). De nye
nøgler tilføjes i rodens `.env.schema` og i Infisical under både Development
og Production, i samme ændring som koden, der bruger dem. Ingen hemmelig
nøgle må stå i mobilens pick-liste.

Lokalt rammer iOS-simulatoren api'en på `localhost`. Android-emulatoren og
en fysisk telefon har brug for maskinens adresse; det følger det, `pnpm
dev:phone` allerede gør for web.

## EAS og CI

- `eas.json`: `development` (development client, intern), `preview`
  (intern distribution) og `production`. Kun `development` bruges i den her
  bid.
- CI (`.github/workflows/ci.yml`) kører allerede `pnpm lint` og `pnpm
  typecheck` over alle workspaces, så mobilen kommer med af sig selv, når
  den har de to scripts. Mobilen har intet `build`-script, så CI's
  build-trin springer den over, og intet `dev`-script, så `pnpm dev` ikke
  starter Metro.

## Rækkefølge

1. **Spike (smides væk, hvis den fejler):** en tom Expo SDK 58-app i
   `apps/mobile` med NativeWind 4.2 og Reanimated, der viser én klasse i
   iOS-simulatoren og importerer noget fra `@storvify/shared`. Fejler
   NativeWind med SDK 58, stopper vi og vælger igen (NativeWind 5 rc eller
   StyleSheet).
2. Tekster og tokens i `packages/shared`; `apps/app` og `e2e` peger på dem.
3. Komponentbiblioteket og oversigtsskærmen.
4. Login med mail, så Apple, så Google.
5. Biblioteket.
6. EAS-profiler, CI og docs.

## Test og verifikation

- **Én test:** `translate()` erstatter `{navn}` med variablen og giver en
  tom streng for en, der mangler. Logikken flytter fra `apps/app` til
  `shared`, hvor den nu deles af to apps; resten er markup, config og kald,
  som typecheck og build dækker.
- `pnpm typecheck`, `pnpm lint` og build af `apps/app` efter flytningen af
  teksterne, og `pnpm e2e` mod det lokale setup.
- I iOS-simulatoren og på en Android-emulator: log ind med hver af de tre
  metoder, se biblioteket, log ud. Screenshots af login, bibliotek og
  komponentoversigten i begge temaer.

## Docs

- `docs/ARCHITECTURE.md`: `apps/mobile` i tabellen over apps, og at
  tekster og tokens nu ligger i `packages/shared`.
- `docs/STYLEGUIDE.md`: mobilen bruger NativeWind og `lucide-react-native`.
- `docs/DEPLOYMENT.md`: de nye env-nøgler og EAS.
- `docs/RETENTION.md` ændres ikke: der gemmes ingen nye brugerdata på
  serveren, kun sessionen på enheden, som web også gemmer i browseren.

## Ikke med

Oprettelse med mail, interview og optagelse (#36), smagsprøven, push og
universal links (#38), EAS Update, Sentry, temavalg og høj kontrast i appen,
at læse eller lytte til en bog, betaling.
