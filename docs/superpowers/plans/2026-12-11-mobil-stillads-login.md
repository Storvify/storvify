# Mobilappen, første bid: implementeringsplan

> **For agentiske workers:** PÅKRÆVET SUB-SKILL: brug superpowers:subagent-driven-development (anbefalet) eller superpowers:executing-plans til at gennemføre planen opgave for opgave. Trinene bruger checkbokse (`- [ ]`).

**Mål:** `apps/mobile` (Expo) kører på iOS og Android, man logger ind med mail, Apple eller Google og ser sit bibliotek, bygget med et komponentbibliotek efter "Storvify - Designsystem".

**Arkitektur:** Mobilen deler logik med web gennem `packages/shared` (tekster, tokens, kortets undertekst) og `packages/api-client` (api og hooks), men har sin egen UI i `apps/mobile/src/components/ui`. Styling med NativeWind 4.2, hvor farverne er CSS-variabler pr. tema bygget fra `tokens.ts`. Login går gennem Supabase Auth med id-tokens fra Apple og Google.

**Teknik:** Expo SDK 58, Expo Router, TypeScript, NativeWind 4.2 + Tailwind 3.4, Reanimated, supabase-js, TanStack Query, varlock (`@varlock/expo-integration`), `lucide-react-native`, `@expo/vector-icons`, `expo-apple-authentication`, `@react-native-google-signin/google-signin`, vitest (kun i `packages/shared`).

**Spec:** `docs/superpowers/specs/2026-12-11-mobil-stillads-login-design.md`. Læs den før første opgave.

## Globale regler

- **Claude committer og pusher aldrig.** Hver opgave slutter med "Stop", og udvikleren committer selv (`PROJECT.md`).
- Bliv på `main`. Ingen worktrees, ingen branches, ingen stash.
- Kommentarer, docs og nye tekster på dansk. UI-tekst ligger kun i `packages/shared/src/i18n/app.da.json` og `app.en.json`, aldrig hardcoded i komponenter.
- Ingen værdier i env-filer. Kun offentlige nøgler i mobilens pick-liste. En ny nøgle tilføjes i rodens `.env.schema`, i mobilens pick-liste og i Infisical under Development og Production i samme ændring.
- Mobilen kalder kun api'en via `@storvify/api-client`. Ingen læsning eller skrivning i Supabase-tabeller.
- Ikoner: Lucide-former med streg 1.8 gennem `apps/mobile/src/components/icons.tsx`. Brandlogoer (Apple, Google) fra `@expo/vector-icons` gennem samme fil. Ingen håndtegnede SVG-stier.
- Knapper har aldrig en kant. Felter har en kant. Brødtekst 18px, aldrig løbende tekst under 16px. Turkis kun til stemme og AI.
- Bundle id og application id: `com.storvify.app`. URL-scheme: `storvify`. Redirect efter OAuth: `storvify://auth`.
- Expo-pakker installeres med `pnpm --filter @storvify/mobile exec expo install <pakke>`, så versionen passer til SDK 58. Kun `nativewind@^4.2.7` og `tailwindcss@^3.4.19` angives med version.
- Mobilen har intet `build`- og intet `dev`-script. Så tager CI's build-trin og rodens `pnpm dev` den ikke med.

## Filer

**Ændres i `packages/shared`**
- `src/i18n/app.da.json`, `src/i18n/app.en.json`: flyttet fra `apps/app/src/i18n/`, plus nye `mobile.*`-nøgler.
- `src/app-text.ts`: `AppTextKey`, `Translate`, `appMessages`, `translate()`.
- `src/app-text.test.ts`: den ene test.
- `src/book-card.ts`: `bookCardSubtitle()` og `sinceDays()`, flyttet fra `apps/app/src/pages/library/library.tsx`.
- `src/tokens.ts`: designsystemets tokens.
- `src/index.ts`: eksporterer de tre nye moduler.

**Ændres i `apps/app` og `e2e`**
- `apps/app/src/i18n/i18n.tsx`: henter tekster og `translate` fra shared.
- `apps/app/src/pages/library/library.tsx`: bruger `bookCardSubtitle` og `sinceDays` fra shared.
- `e2e/tests/public.spec.ts`, `e2e/tests/signed-in.spec.ts`: ny sti til `app.da.json`.
- Slettes: `apps/app/src/i18n/da.json`, `apps/app/src/i18n/en.json`.

**Oprettes i `apps/mobile`**
- `package.json`, `app.config.ts`, `eas.json`, `.env.schema`, `babel.config.js`, `metro.config.js`, `tailwind.config.js`, `global.css`, `nativewind-env.d.ts`, `tsconfig.json`, `.gitignore`.
- `assets/`: logo-PNG'er, ikon og splash, kopieret fra `apps/app/public/brand`.
- `src/app/_layout.tsx`, `src/app/(auth)/_layout.tsx`, `src/app/(auth)/login.tsx`, `src/app/(app)/_layout.tsx`, `src/app/(app)/index.tsx`, `src/app/dev/komponenter.tsx`.
- `src/components/icons.tsx` og `src/components/ui/` med `text.tsx`, `button.tsx`, `field.tsx`, `alert.tsx`, `loading.tsx`, `book-card.tsx`, `empty-state.tsx`, `logo.tsx`, `icon.tsx`.
- `src/components/auth/apple-button.tsx`, `src/components/auth/google-button.tsx`.
- `src/lib/theme.ts`, `src/lib/supabase.ts`, `src/lib/secure-storage.ts`, `src/lib/session.tsx`, `src/lib/api.ts`.
- `src/i18n/i18n.tsx`.

**Ændres i roden**
- `.env.schema`: `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_WEB_CLIENT_ID`.
- `eslint.config.mjs`: mobilens filer og config-filer.
- `.gitignore`: `apps/mobile/ios`, `apps/mobile/android`, `apps/mobile/.expo`.
- `docs/ARCHITECTURE.md`, `docs/STYLEGUIDE.md`, `docs/DEPLOYMENT.md`.

## Manuelt arbejde for Marc (kan ikke gøres af en agent)

Gøres før opgave 8 og 9 kan testes. Opgave 1-7 og 10 kan bygges uden.

1. **Expo:** `pnpm --filter @storvify/mobile exec eas init` (log ind som organisationen). Skriver `extra.eas.projectId` og `owner`, som indsættes i `app.config.ts`.
2. **Apple:** app-id `com.storvify.app` med "Sign in with Apple". EAS kan slå capability'en til selv ved første build.
3. **Google Cloud** (samme projekt som web-klienten til Supabase):
   - OAuth-klient af typen iOS med bundle id `com.storvify.app`.
   - OAuth-klient af typen Android med package `com.storvify.app` og SHA-1 fra `eas credentials` (development-nøglen nu, production senere).
   - Web-klientens id er `GOOGLE_WEB_CLIENT_ID`, iOS-klientens id er `GOOGLE_IOS_CLIENT_ID`.
4. **Infisical** (Development og Production): `GOOGLE_IOS_CLIENT_ID` og `GOOGLE_WEB_CLIENT_ID`.
5. **Supabase** (Authentication → Providers og URL Configuration):
   - Apple: `com.storvify.app` tilføjes i Client IDs.
   - Google: web- og iOS-klienternes id'er i Client IDs (kommasepareret), og "Skip nonce check" slået til (Googles iOS-SDK sætter selv et nonce).
   - Redirect URLs: `storvify://auth`.

---

### Opgave 1: Stilladset og NativeWind-spike

Fejler trin 8, stopper opgaven. Rapportér fejlen, og vælg om sammen med Marc (NativeWind 5 rc eller StyleSheet). Så slettes `apps/mobile` igen.

**Filer:**
- Opret: `apps/mobile/` (via create-expo-app), `apps/mobile/babel.config.js`, `metro.config.js`, `tailwind.config.js`, `global.css`, `nativewind-env.d.ts`, `src/app/_layout.tsx`, `src/app/index.tsx`
- Ændr: `.gitignore`, `eslint.config.mjs`

**Grænseflader:**
- Producerer: workspace `@storvify/mobile` med scripts `start`, `ios`, `android`, `typecheck`, `lint`. Expo Router-rod i `src/app`.

- [ ] **Trin 1: Opret appen**

```bash
cd /Users/marcmoller/Documents/GitHub/storvify
pnpm create expo-app@latest apps/mobile --template blank-typescript@sdk-58 --no-install
rm apps/mobile/App.tsx apps/mobile/index.ts
```

- [ ] **Trin 2: Ret `apps/mobile/package.json`**

Sæt `"name": "@storvify/mobile"`, `"version": "0.1.0"`, `"private": true`, `"main": "expo-router/entry"`, og erstat `scripts` med:

```json
"scripts": {
  "start": "expo start",
  "ios": "expo run:ios",
  "android": "expo run:android",
  "typecheck": "tsc --noEmit",
  "lint": "eslint ."
}
```

Tilføj `"@storvify/shared": "workspace:*"` i `dependencies`. (`typecheck` får `varlock codegen &&` foran i opgave 2.)

- [ ] **Trin 3: Installér router og NativeWind**

```bash
pnpm install
pnpm --filter @storvify/mobile exec expo install expo-router expo-linking expo-constants expo-status-bar react-native-safe-area-context react-native-screens react-native-reanimated react-native-worklets
pnpm --filter @storvify/mobile add nativewind@^4.2.7
pnpm --filter @storvify/mobile add -D tailwindcss@^3.4.19
```

- [ ] **Trin 4: Config-filer**

`apps/mobile/babel.config.js`:

```js
// NativeWind kræver sin egen JSX-import og Babel-preset (nativewind.dev, v4).
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
  };
};
```

`apps/mobile/metro.config.js`:

```js
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

// Expo finder selv pnpm-workspacet, så watchFolders sættes ikke.
const config = getDefaultConfig(__dirname);

module.exports = withNativeWind(config, { input: './global.css' });
```

`apps/mobile/tailwind.config.js`:

```js
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: { extend: {} },
  plugins: [],
};
```

`apps/mobile/global.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

`apps/mobile/nativewind-env.d.ts`:

```ts
/// <reference types="nativewind/types" />
```

I `apps/mobile/tsconfig.json`: behold `"extends": "expo/tsconfig.base"`, sæt `"strict": true`, og `"include": ["**/*.ts", "**/*.tsx", ".expo/types/**/*.ts", "expo-env.d.ts", "nativewind-env.d.ts"]`.

- [ ] **Trin 5: En skærm, der beviser kæden**

`apps/mobile/src/app/_layout.tsx`:

```tsx
import '../../global.css';
import { Stack } from 'expo-router';

export default function RootLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
```

`apps/mobile/src/app/index.tsx` (erstattes i opgave 7):

```tsx
import { LocaleSchema } from '@storvify/shared';
import { Text, View } from 'react-native';

// Spike: én NativeWind-klasse og én import fra @storvify/shared.
export default function Spike() {
  return (
    <View className="flex-1 items-center justify-center bg-[#fcf6ea]">
      <Text className="text-2xl text-[#45062a]">{LocaleSchema.options.join(' / ')}</Text>
    </View>
  );
}
```

- [ ] **Trin 6: `.gitignore` og ESLint**

Tilføj i rodens `.gitignore`:

```
# Expo: native mapper bygges af prebuild (CNG) og committes ikke
apps/mobile/ios/
apps/mobile/android/
apps/mobile/.expo/
apps/mobile/expo-env.d.ts
```

I `eslint.config.mjs`: føj `'apps/mobile/ios/**'`, `'apps/mobile/android/**'` og `'apps/mobile/.expo/**'` til `ignores`. Føj `'apps/mobile/**/*.{ts,tsx}'` til `files` i react-hooks-blokken. Tilføj en blok til CommonJS-config-filerne:

```js
  {
    // Expo, Metro, Babel og Tailwind læser config som CommonJS.
    files: ['apps/mobile/*.config.js'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
```

- [ ] **Trin 7: Byg packages og kør typecheck og lint**

```bash
pnpm --filter @storvify/shared build
pnpm --filter @storvify/mobile typecheck
pnpm --filter @storvify/mobile lint
```

Forventet: begge uden fejl.

- [ ] **Trin 8: Spike i iOS-simulatoren**

Åbn simulatorpanelet (`mcp__Claude_Code_iOS_Simulator__control` med `attach`), kør `pnpm --filter @storvify/mobile ios` i baggrunden, og tag et screenshot.
Forventet: cream baggrund, bordeaux tekst "da / en". Viser skærmen en fejl om Reanimated, worklets eller NativeWind, stopper opgaven her.

- [ ] **Trin 9: Stop.** Marc committer.

---

### Opgave 2: Env, app-config og EAS

**Filer:**
- Opret: `apps/mobile/.env.schema`, `apps/mobile/app.config.ts`, `apps/mobile/eas.json`
- Slet: `apps/mobile/app.json`
- Ændr: rodens `.env.schema`, `apps/mobile/package.json`, `apps/mobile/babel.config.js`, `apps/mobile/metro.config.js`, `docs/DEPLOYMENT.md`

**Grænseflader:**
- Producerer: `import { ENV } from 'varlock/env'` i mobilen med `API_URL`, `APP_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_WEB_CLIENT_ID`.

- [ ] **Trin 1: Nye nøgler i rodens `.env.schema`**

Under Supabase-afsnittet (efter `SUPABASE_SECRET_KEY`):

```
# ---------------------------------------------------------------------------
# Google-login i mobilappen (docs/DEPLOYMENT.md, "Mobilappen")
# ---------------------------------------------------------------------------

# OAuth-klient af typen Web i Google Cloud. Ikke en hemmelighed: id'et står i
# appen og bruges til at få et id-token, Supabase kan godkende.
# @type=string(endsWith=".apps.googleusercontent.com")
GOOGLE_WEB_CLIENT_ID=infisical()

# OAuth-klient af typen iOS (bundle id com.storvify.app). Ikke en hemmelighed.
# @type=string(endsWith=".apps.googleusercontent.com")
GOOGLE_IOS_CLIENT_ID=infisical()
```

Bed Marc lægge værdierne i Infisical under Development og Production (manuelt punkt 4), før api'en genstartes. Nøglerne er påkrævede, så uden værdier starter api og worker ikke.

- [ ] **Trin 2: `apps/mobile/.env.schema`**

```
# mobile-env-schema. Se rodens .env.schema for hvordan værdierne hentes.
#
# Alt her bliver bundlet i appen – importér aldrig hemmeligheder.
# @defaultRequired=infer @defaultSensitive=false
# @cache=memory
# @import("../../.env.schema", pick=[INFISICAL_PROJECT_ID, INFISICAL_ENVIRONMENT, INFISICAL_CLIENT_ID, INFISICAL_CLIENT_SECRET, API_URL, APP_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, GOOGLE_IOS_CLIENT_ID, GOOGLE_WEB_CLIENT_ID])
# @import("../../.env.local", allowMissing=true)
# @generateTsTypes(path=env.d.ts)
# ---
```

- [ ] **Trin 3: varlock i Babel og Metro**

```bash
pnpm --filter @storvify/mobile add varlock @varlock/infisical-plugin
pnpm --filter @storvify/mobile add -D @varlock/expo-integration
```

`babel.config.js` får pluginnet:

```js
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
    // Erstatter ENV.X med værdien ved build og afviser hemmelige nøgler.
    plugins: [require('@varlock/expo-integration/babel-plugin')],
  };
};
```

`metro.config.js`:

```js
const { getDefaultConfig } = require('expo/metro-config');
const { withVarlockMetroConfig } = require('@varlock/expo-integration/metro-config');
const { withNativeWind } = require('nativewind/metro');

// Expo finder selv pnpm-workspacet, så watchFolders sættes ikke.
const config = withVarlockMetroConfig(getDefaultConfig(__dirname));

module.exports = withNativeWind(config, { input: './global.css' });
```

`typecheck` i `package.json` bliver `"varlock codegen && tsc --noEmit"`, og `env.d.ts` føjes til `include` i `tsconfig.json`.

- [ ] **Trin 4: `apps/mobile/app.config.ts`** (erstatter `app.json`)

```ts
import 'varlock/auto-load';
import type { ExpoConfig } from 'expo/config';
import { ENV } from 'varlock/env';

// Googles iOS-SDK vender tilbage til appen på klient-id'et skrevet baglæns.
const googleIosUrlScheme = ENV.GOOGLE_IOS_CLIENT_ID.split('.').reverse().join('.');

export default (): ExpoConfig => ({
  name: 'Storvify',
  slug: 'storvify',
  scheme: 'storvify',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.storvify.app',
    supportsTablet: true,
    usesAppleSignIn: true,
  },
  android: {
    package: 'com.storvify.app',
    adaptiveIcon: { foregroundImage: './assets/icon.png', backgroundColor: '#45062a' },
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-apple-authentication',
    ['expo-splash-screen', { image: './assets/splash.png', backgroundColor: '#fcf6ea', imageWidth: 200, dark: { backgroundColor: '#1c0a12' } }],
    ['@react-native-google-signin/google-signin', { iosUrlScheme: googleIosUrlScheme }],
  ],
  experiments: { typedRoutes: true },
  // owner og extra.eas.projectId sættes fra `eas init` (manuelt punkt 1).
});
```

Kopiér ikon og splash:

```bash
cp apps/app/public/brand/ikon/storvify-appikon-1024.png apps/mobile/assets/icon.png
cp apps/app/public/brand/symbol/storvify-symbol-lys.png apps/mobile/assets/splash.png
rm apps/mobile/app.json
```

Plugins til pakker, der installeres i senere opgaver (`expo-secure-store`, `expo-apple-authentication`, `expo-splash-screen`, google-signin), kan ikke indlæses endnu. Installér dem nu, så config'en virker:

```bash
pnpm --filter @storvify/mobile exec expo install expo-secure-store expo-apple-authentication expo-splash-screen @react-native-google-signin/google-signin
```

- [ ] **Trin 5: `apps/mobile/eas.json`**

```json
{
  "cli": { "version": ">= 16.0.0", "appVersionSource": "remote" },
  "build": {
    "development": { "developmentClient": true, "distribution": "internal" },
    "preview": { "distribution": "internal" },
    "production": { "autoIncrement": true }
  },
  "submit": { "production": {} }
}
```

```bash
pnpm --filter @storvify/mobile exec expo install expo-dev-client
```

- [ ] **Trin 6: Verificér**

```bash
pnpm --filter @storvify/mobile typecheck
pnpm --filter @storvify/mobile exec expo config --type public
```

Forventet: typecheck uden fejl. `expo config` viser `bundleIdentifier: com.storvify.app` og en `iosUrlScheme`, der begynder med `com.googleusercontent.apps.`. Mangler værdierne i Infisical, fejler varlock med navnet på nøglen; så venter trinnet på manuelt punkt 4.

- [ ] **Trin 7: `docs/DEPLOYMENT.md`**

Tilføj et afsnit "Mobilappen" med: workspace `apps/mobile`, at den bygges med EAS (profilerne development, preview, production) og ikke i Coolify, at kun offentlige nøgler står i `apps/mobile/.env.schema`, de to nye Google-nøgler og hvor de kommer fra, og Supabase-opsætningen fra "Manuelt arbejde" punkt 5.

- [ ] **Trin 8: Stop.** Marc committer.

---

### Opgave 3: Delte tekster i `packages/shared`

**Filer:**
- Flyt: `apps/app/src/i18n/da.json` → `packages/shared/src/i18n/app.da.json`, `en.json` → `app.en.json`
- Opret: `packages/shared/src/app-text.ts`, `packages/shared/src/app-text.test.ts`
- Ændr: `packages/shared/src/index.ts`, `apps/app/src/i18n/i18n.tsx`, `e2e/tests/public.spec.ts`, `e2e/tests/signed-in.spec.ts`, `docs/ARCHITECTURE.md`

**Grænseflader:**
- Producerer (fra `@storvify/shared`):
  - `type AppTextKey = keyof typeof da`
  - `type TextVars = Record<string, string | number>`
  - `type Translate = (key: AppTextKey, vars?: TextVars) => string`
  - `const appMessages: Record<Locale, Record<AppTextKey, string>>`
  - `function translate(locale: Locale, key: AppTextKey, vars?: TextVars): string`

- [ ] **Trin 1: Flyt filerne**

```bash
git mv apps/app/src/i18n/da.json packages/shared/src/i18n/app.da.json
git mv apps/app/src/i18n/en.json packages/shared/src/i18n/app.en.json
```

(`git mv` flytter kun filerne i arbejdsmappen og indekset. Det er ikke et commit.)

- [ ] **Trin 2: Skriv testen, der fejler**

`packages/shared/src/app-text.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { translate } from './app-text';

describe('translate', () => {
  it('sætter variabler ind og giver en tom streng for en, der mangler', () => {
    expect(translate('da', 'library.greeting', { name: 'Karen' })).toBe('Hej Karen');
    expect(translate('da', 'library.greeting')).toBe('Hej ');
  });
});
```

- [ ] **Trin 3: Kør den**

Kør: `pnpm --filter @storvify/shared exec vitest run src/app-text.test.ts`
Forventet: FAIL, fordi `./app-text` ikke findes.

- [ ] **Trin 4: `packages/shared/src/app-text.ts`**

```ts
import da from './i18n/app.da.json';
import en from './i18n/app.en.json';
import type { Locale } from './locale';

// Teksterne i app og mobil. Ligger her, så de kun findes ét sted (#34).

export type AppTextKey = keyof typeof da;
export type TextVars = Record<string, string | number>;
export type Translate = (key: AppTextKey, vars?: TextVars) => string;

// en skal have præcis de samme nøgler som da; typecheck fanger en manglende.
export const appMessages: Record<Locale, Record<AppTextKey, string>> = { da, en };

/** Teksten på sproget med {navn} erstattet. En variabel, der ikke er sendt med, bliver tom. */
export function translate(locale: Locale, key: AppTextKey, vars?: TextVars): string {
  return appMessages[locale][key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars?.[name] ?? ''));
}
```

Føj `export * from './app-text';` til `packages/shared/src/index.ts`.

- [ ] **Trin 5: Kør testen igen**

Kør: `pnpm --filter @storvify/shared exec vitest run src/app-text.test.ts`
Forventet: PASS.

- [ ] **Trin 6: `apps/app` bruger shared**

I `apps/app/src/i18n/i18n.tsx`: fjern `import da from './da.json'`, `import en from './en.json'` og konstanten `messages`. Importér fra shared, og lad `Key` og `t` bruge den:

```tsx
import { LocaleSchema, translate, type AppTextKey, type Locale, type TextVars } from '@storvify/shared';

export type Key = AppTextKey;
```

og i provideren:

```tsx
  function t(key: Key, vars?: TextVars) {
    return translate(locale, key, vars);
  }
```

Resten af filen (startsprog, `setLocale`, `useI18n`, `Translate`) er uændret.

- [ ] **Trin 7: e2e peger på den nye sti**

I begge filer:

```ts
import da from '../../packages/shared/src/i18n/app.da.json' with { type: 'json' };
```

- [ ] **Trin 8: Verificér**

```bash
pnpm --filter @storvify/shared build
pnpm --filter @storvify/shared test
pnpm --filter @storvify/app typecheck
pnpm --filter @storvify/app test
pnpm --filter @storvify/app lint
pnpm --filter @storvify/e2e exec tsc --noEmit
```

Forventet: alt grønt. Kør `pnpm e2e` mod det lokale dev-setup, hvis det kører (`pnpm dev`); ellers skriv i rapporten, at e2e ikke er kørt.

- [ ] **Trin 9: `docs/ARCHITECTURE.md`**

I tabellen: `packages/shared` får "tekster til app og mobil (`i18n/app.*.json`)". Under "i18n-regler": appens tekster ligger i `packages/shared/src/i18n/app.da.json` og `app.en.json`, som `apps/app` og `apps/mobile` begge læser.

- [ ] **Trin 10: Stop.** Marc committer.

---

### Opgave 4: Bogkortets undertekst i `packages/shared`

Reglen for teksten under en bogs titel må kun stå ét sted, når mobilen også viser den.

**Filer:**
- Opret: `packages/shared/src/book-card.ts`
- Ændr: `packages/shared/src/index.ts`, `apps/app/src/pages/library/library.tsx:53-96`

**Grænseflader:**
- Forbruger: `Translate` fra opgave 3, `Book` fra `./book`.
- Producerer: `function sinceDays(iso: string, locale: string): string` og `function bookCardSubtitle(book: Book, t: Translate, locale: string): string | string[]`.

- [ ] **Trin 1: Flyt funktionerne**

Opret `packages/shared/src/book-card.ts` med `sinceDays` og `cardSubtitle` fra `library.tsx:53-96`, uændret bortset fra navnet `bookCardSubtitle`, `export` og importerne:

```ts
import type { Translate } from './app-text';
import type { Book } from './book';

/** "i går", "for 3 dage siden" … på sproget. */
export function sinceDays(iso: string, locale: string): string {
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(
    Math.round((Date.parse(iso) - Date.now()) / 86_400_000),
    'day',
  );
}

// Teksten under titlen følger bogens livscyklus (canvasset "Bogkort - livscyklus").
// Den følger trinnet, ikke status: status er allerede 'ready' fra købet, mens
// resten af bogen skrives, gennemlæses og læses op. Bruges af app og mobil.
export function bookCardSubtitle(book: Book, t: Translate, locale: string): string | string[] {
  const { stage, actor } = book.progress;
  const turn = actor === 'user' ? 'user' : 'storvify';
  switch (stage) {
    case 'setup':
    case 'interview':
    case 'memories':
      return book.lastAnswerAt
        ? t('books.lastConversation', { when: sinceDays(book.lastAnswerAt, locale) })
        : t('books.firstConversation');
    case 'facts':
      return t(`books.stage.facts.${turn}`);
    case 'outline':
      return t(`books.stage.outline.${turn}`);
    case 'sample':
      return t(`books.stage.sample.${turn}`);
    case 'writing': {
      const { done, total } = book.chapters;
      return total > 0
        ? t('books.stage.writing', { current: Math.min(done + 1, total), total })
        : t('progress.stage.writing');
    }
    case 'review':
      return t('books.stage.review');
    case 'voicing':
      return t('books.stage.voicing');
  }
  // Uden lyd er bogen kun en bog, indtil oplæsningen er bygget.
  if (book.status === 'ready') {
    const { total } = book.chapters;
    return [
      t(book.audioSeconds > 0 ? 'books.bookAndAudio' : 'books.bookOnly'),
      t(total === 1 ? 'library.chapterCount.one' : 'library.chapterCount.other', { count: total }),
    ];
  }
  return t(`status.${book.status}`);
}
```

Før du kopierer: sammenlign linje for linje med `library.tsx:53-96` i den aktuelle fil. Har den ændret sig, er filen kilden, ikke blokken her.

Føj `export * from './book-card';` til `packages/shared/src/index.ts`.

- [ ] **Trin 2: `library.tsx` bruger shared**

Slet de lokale `sinceDays` og `cardSubtitle` (linje 53-96). Importér `bookCardSubtitle` og `sinceDays` fra `@storvify/shared`, og erstat de fire kald `cardSubtitle(book, t, locale)` med `bookCardSubtitle(book, t, locale)`. `sinceDays(current.updatedAt, locale)` på linje 373 bliver stående. Fjern `type Translate` fra importen fra `../../i18n/i18n`, hvis den ikke længere bruges.

- [ ] **Trin 3: Verificér**

```bash
pnpm --filter @storvify/shared build
pnpm --filter @storvify/shared typecheck
pnpm --filter @storvify/app typecheck
pnpm --filter @storvify/app lint
```

Forventet: grønt. Ingen ny test: funktionen er flyttet uændret.

- [ ] **Trin 4: Stop.** Marc committer.

---

### Opgave 5: Tokens og temaer

**Filer:**
- Opret: `packages/shared/src/tokens.ts`, `apps/mobile/src/lib/theme.ts`
- Ændr: `packages/shared/src/index.ts`, `apps/mobile/tailwind.config.js`, `apps/mobile/src/app/_layout.tsx`

**Grænseflader:**
- Producerer (fra `@storvify/shared`): `const tokens` med `colors.light` og `colors.dark` (nøglerne nedenfor), `radius`, `space`, `text`, `type ColorRole = keyof typeof tokens.colors.light`.
- Producerer (mobil): `themeVars: Record<'light' | 'dark', ReturnType<typeof vars>>` og `useTheme(): { scheme: 'light' | 'dark'; colors: Record<ColorRole, string> }` i `src/lib/theme.ts`. Tailwind-klasser: `bg-base-100`, `bg-base-200`, `border-base-300`, `text-base-content`, `bg-primary`, `text-primary-content`, `bg-secondary`, `text-secondary-content`, `bg-accent`, `text-accent-content`, `bg-neutral`, `text-neutral-content`, `bg-error`, `text-error`, `text-error-content`, `border-field`, `bg-overlay`, `rounded-selector`, `rounded-field`, `rounded-input`, `rounded-box`, `rounded-swatch`, `font-sans`, `font-sans-medium`, `font-sans-bold`, `font-display`.

- [ ] **Trin 1: `packages/shared/src/tokens.ts`**

Værdierne er fra designsystemets `project/tokens.json` og `README.md` ("Storvify - Designsystem" på claude.ai). Ændres en værdi, rettes den først dér, så her, så i `apps/app/src/index.css`.

```ts
// Designsystemets tokens ("Storvify - Designsystem", project/tokens.json).
// Mobilen bygger sine temaer herfra. apps/app har de samme værdier i
// index.css, fordi Tailwind 4-CSS ikke kan importere TypeScript; ret begge.

const shared = {
  secondary: '#ff665e',
  secondaryContent: '#45062a',
  accent: '#18d8b6',
  accentContent: '#45062a',
} as const;

export const tokens = {
  colors: {
    light: {
      base100: '#fcf6ea',
      base200: '#f5ecdc',
      base300: '#e9dcc6',
      baseContent: '#45062a',
      primary: '#45062a',
      primaryContent: '#fcf6ea',
      ...shared,
      neutral: '#431521',
      neutralContent: '#fcf6ea',
      error: '#c2362f',
      errorContent: '#fcf6ea',
      overlay: 'rgba(31, 26, 20, 0.15)',
      fieldBorder: '#e9dcc6',
    },
    dark: {
      base100: '#1c0a12',
      base200: '#28101b',
      base300: '#3d1828',
      baseContent: '#fcf6ea',
      primary: '#fcf6ea',
      primaryContent: '#45062a',
      ...shared,
      neutral: '#fcf6ea',
      neutralContent: '#45062a',
      error: '#ef5a52',
      errorContent: '#1c0a12',
      overlay: 'rgba(8, 3, 5, 0.6)',
      fieldBorder: '#8c6b78',
    },
  },
  // px
  radius: { selector: 16, field: 32, input: 12, box: 24, swatch: 18 },
  space: { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32, 12: 48, 18: 72, 24: 96 },
  // px; lineHeight som faktor, letterSpacing i em
  text: {
    h1: { fontSize: 56, lineHeight: 1.1, fontWeight: 700, letterSpacing: -0.02 },
    h2: { fontSize: 32, lineHeight: 1.2, fontWeight: 400, letterSpacing: -0.01 },
    h3: { fontSize: 28, lineHeight: 1.25, fontWeight: 500, letterSpacing: -0.01 },
    lead: { fontSize: 20, lineHeight: 1.6, fontWeight: 400, letterSpacing: 0 },
    body: { fontSize: 18, lineHeight: 1.6, fontWeight: 400, letterSpacing: 0 },
    bodySm: { fontSize: 15, lineHeight: 1.55, fontWeight: 400, letterSpacing: 0 },
    label: { fontSize: 13, lineHeight: 1.4, fontWeight: 500, letterSpacing: 0.12 },
  },
  /** Dæmpet tekst er tekstfarven med denne opacitet (sv-muted), aldrig lavere. */
  mutedOpacity: 0.72,
} as const;

export type ColorRole = keyof typeof tokens.colors.light;
```

Tjek `error` og `errorContent` i lyst og mørkt tema mod `apps/app/src/index.css` (`--color-error`, `--color-error-content` i de to temaer). README'en siger `#C2362F`/cream i lyst og `#EF5A52`/Night Ink i mørkt; står der noget andet i `index.css`, så spørg Marc, før du vælger.

Føj `export * from './tokens';` til `packages/shared/src/index.ts`, og byg: `pnpm --filter @storvify/shared build`.

- [ ] **Trin 2: Fonte**

```bash
pnpm --filter @storvify/mobile exec expo install expo-font @expo-google-fonts/dm-sans @expo-google-fonts/nunito
```

- [ ] **Trin 3: `apps/mobile/src/lib/theme.ts`**

```ts
import { tokens, type ColorRole } from '@storvify/shared';
import { vars } from 'nativewind';
import { useColorScheme } from 'react-native';

type Scheme = 'light' | 'dark';

// Tailwind-klassernes CSS-variabler. Farverne gemmes som "r g b", så
// opacitet virker (bg-primary/80). overlay har sin egen alfa og bruges hel.
const cssName: Record<ColorRole, string> = {
  base100: '--color-base-100',
  base200: '--color-base-200',
  base300: '--color-base-300',
  baseContent: '--color-base-content',
  primary: '--color-primary',
  primaryContent: '--color-primary-content',
  secondary: '--color-secondary',
  secondaryContent: '--color-secondary-content',
  accent: '--color-accent',
  accentContent: '--color-accent-content',
  neutral: '--color-neutral',
  neutralContent: '--color-neutral-content',
  error: '--color-error',
  errorContent: '--color-error-content',
  overlay: '--color-overlay',
  fieldBorder: '--color-field',
};

function channels(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

function themeFor(scheme: Scheme) {
  const colors = tokens.colors[scheme];
  return vars(
    Object.fromEntries(
      (Object.keys(cssName) as ColorRole[]).map((role) => [
        cssName[role],
        role === 'overlay' ? colors[role] : channels(colors[role]),
      ]),
    ),
  );
}

export const themeVars: Record<Scheme, ReturnType<typeof vars>> = {
  light: themeFor('light'),
  dark: themeFor('dark'),
};

/** Temaet følger telefonen. Farverne bruges, hvor en klasse ikke kan (ikoner, StatusBar). */
export function useTheme() {
  const scheme: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, colors: tokens.colors[scheme] };
}
```

- [ ] **Trin 4: `apps/mobile/tailwind.config.js`**

```js
const { tokens } = require('@storvify/shared');

const rgb = (name) => `rgb(var(${name}) / <alpha-value>)`;
const px = (n) => `${n}px`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      // Samme rollenavne som daisyUI i apps/app. Værdierne sættes pr. tema i src/lib/theme.ts.
      colors: {
        'base-100': rgb('--color-base-100'),
        'base-200': rgb('--color-base-200'),
        'base-300': rgb('--color-base-300'),
        'base-content': rgb('--color-base-content'),
        primary: rgb('--color-primary'),
        'primary-content': rgb('--color-primary-content'),
        secondary: rgb('--color-secondary'),
        'secondary-content': rgb('--color-secondary-content'),
        accent: rgb('--color-accent'),
        'accent-content': rgb('--color-accent-content'),
        neutral: rgb('--color-neutral'),
        'neutral-content': rgb('--color-neutral-content'),
        error: rgb('--color-error'),
        'error-content': rgb('--color-error-content'),
        field: rgb('--color-field'),
        overlay: 'var(--color-overlay)',
      },
      borderRadius: Object.fromEntries(Object.entries(tokens.radius).map(([k, v]) => [k, px(v)])),
      // Android kender ikke fontWeight med egne fonte, så hver vægt er sin egen familie.
      fontFamily: {
        sans: ['DMSans_400Regular'],
        'sans-medium': ['DMSans_500Medium'],
        'sans-bold': ['DMSans_700Bold'],
        display: ['Nunito_700Bold'],
      },
    },
  },
  plugins: [],
};
```

- [ ] **Trin 5: Temaet og fontene i roden**

`apps/mobile/src/app/_layout.tsx`:

```tsx
import '../../global.css';
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { Nunito_700Bold } from '@expo-google-fonts/nunito';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { themeVars, useTheme } from '../lib/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { scheme } = useTheme();
  const [fontsLoaded] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_700Bold, Nunito_700Bold });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <View style={themeVars[scheme]} className="flex-1 bg-base-100">
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }} />
    </View>
  );
}
```

Ret spike-skærmen (`src/app/index.tsx`) til `bg-base-100` og `text-base-content font-display` i stedet for hex-værdierne.

- [ ] **Trin 6: Verificér**

```bash
pnpm --filter @storvify/shared typecheck
pnpm --filter @storvify/mobile typecheck
pnpm --filter @storvify/mobile lint
```

Genstart Metro med tom cache (`pnpm --filter @storvify/mobile exec expo start --clear`), og tag screenshots i simulatoren i lyst og mørkt tema (`set_appearance` light/dark). Forventet: cream/bordeaux i lyst, Night Ink/cream i mørkt, teksten i Nunito.

- [ ] **Trin 7: Stop.** Marc committer.

---

### Opgave 6: Komponentbiblioteket og oversigten

Hver komponent følger sit kort i designsystemet (`project/components/<Navn>/README.md` i artefaktet "Storvify - Designsystem") og `docs/STYLEGUIDE.md`. Læs kortet, før komponenten skrives. Ingen tekst i komponenterne; al tekst kommer ind som props.

**Filer:**
- Opret: `apps/mobile/src/components/icons.tsx` og `apps/mobile/src/components/ui/` med `text.tsx`, `button.tsx`, `field.tsx`, `alert.tsx`, `loading.tsx`, `book-card.tsx`, `empty-state.tsx`, `logo.tsx`
- Opret: `apps/mobile/src/app/dev/komponenter.tsx`, `apps/mobile/assets/logo-lys.png`, `apps/mobile/assets/logo-mork.png`
- Ændr: `packages/shared/src/i18n/app.da.json`, `app.en.json` (oversigtens titel), `docs/STYLEGUIDE.md`

**Grænseflader:**
- Forbruger: Tailwind-klasserne og `useTheme()` fra opgave 5.
- Producerer:
  - `Icon({ name, size?, color? })`, hvor `name` er `'mail' | 'lock' | 'logOut' | 'book' | 'chevronRight' | 'alert' | 'apple' | 'google'`
  - `Text({ variant?: 'h1'|'h2'|'h3'|'lead'|'body'|'bodySm'|'label', muted?: boolean, className?, children, ...TextProps })`
  - `Button({ variant?: 'primary'|'soft'|'ghost'|'error', label, onPress, loading?, disabled?, icon?: IconName, className? })`
  - `Field({ label, value, onChangeText, error?, kind?: 'email'|'password'|'text', placeholder? })`
  - `Alert({ message })`
  - `Loading({ label? })`
  - `BookCard({ title, subtitle: string | string[], onPress? })`
  - `EmptyState({ title, text, actionLabel?, onAction? })`
  - `Logo({ className? })`

- [ ] **Trin 1: Ikoner**

```bash
pnpm --filter @storvify/mobile exec expo install react-native-svg @expo/vector-icons
pnpm --filter @storvify/mobile add lucide-react-native
```

`apps/mobile/src/components/icons.tsx`:

```tsx
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { BookOpen, ChevronRight, CircleAlert, Lock, LogOut, Mail, type LucideIcon } from 'lucide-react-native';
import { useTheme } from '../lib/theme';

// Alle ikoner i mobilen går gennem denne fil (docs/STYLEGUIDE.md, "Ikoner").
// Lucide med streg 1.8 som på web; brandlogoer fra Font Awesome, fordi Lucide
// ikke har dem, og react-icons ikke virker i React Native.
const lucide = {
  mail: Mail,
  lock: Lock,
  logOut: LogOut,
  book: BookOpen,
  chevronRight: ChevronRight,
  alert: CircleAlert,
} satisfies Record<string, LucideIcon>;
const brands = { apple: 'apple', google: 'google' } as const;

export type IconName = keyof typeof lucide | keyof typeof brands;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const { colors } = useTheme();
  const tint = color ?? colors.baseContent;
  if (name in brands) {
    return <FontAwesome6 name={brands[name as keyof typeof brands]} size={size} color={tint} />;
  }
  const Lucide = lucide[name as keyof typeof lucide];
  return <Lucide size={size} color={tint} strokeWidth={1.8} />;
}
```

- [ ] **Trin 2: `Text`**

`apps/mobile/src/components/ui/text.tsx`:

```tsx
import { Text as RNText, type TextProps } from 'react-native';

// Typografien fra designsystemet. Nunito kun i h1; al anden tekst i DM Sans.
// Aldrig løbende tekst under 16px: bodySm og label er til hjælpetekst og meta.
const variants = {
  h1: 'font-display text-[34px] leading-[40px] tracking-[-0.6px]',
  h2: 'font-sans text-[28px] leading-[34px] tracking-[-0.3px]',
  h3: 'font-sans-medium text-[24px] leading-[30px]',
  lead: 'font-sans text-[20px] leading-[32px]',
  body: 'font-sans text-[18px] leading-[29px]',
  bodySm: 'font-sans text-[15px] leading-[23px]',
  label: 'font-sans-medium text-[13px] leading-[18px] tracking-[1.5px] uppercase',
} as const;

export type TextVariant = keyof typeof variants;

export function Text({
  variant = 'body',
  muted = false,
  className = '',
  ...props
}: TextProps & { variant?: TextVariant; muted?: boolean; className?: string }) {
  return (
    <RNText
      className={`${variants[variant]} text-base-content ${muted ? 'opacity-[0.72]' : ''} ${className}`}
      {...props}
    />
  );
}
```

H1 og H2 er skaleret ned til mobil (designsystemets 56/32px er desktop; README'en siger "skaleres ned med clamp() på mobil"). Tjek størrelserne mod `apps/app`s H1 på en mobilbredde (`text-*`-klassen på `h1` i fx `pages/auth/login.tsx`), og brug de samme px.

- [ ] **Trin 3: `Button`**

`apps/mobile/src/components/ui/button.tsx`:

```tsx
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Icon, type IconName } from '../icons';
import { Text } from './text';

// Knapper er piller uden kant (docs/STYLEGUIDE.md, "Knapper"). En knap skiller
// sig ud med sin flade: primary til den vigtigste handling, soft til andre,
// ghost til Annullér og Tilbage, error til destruktive handlinger.
const surface = {
  primary: { box: 'bg-primary', text: 'text-primary-content' },
  soft: { box: 'bg-base-200', text: 'text-base-content' },
  ghost: { box: 'bg-transparent', text: 'text-base-content' },
  error: { box: 'bg-error', text: 'text-error-content' },
} as const;

export type ButtonVariant = keyof typeof surface;

export function Button({
  variant = 'primary',
  label,
  onPress,
  loading = false,
  disabled = false,
  icon,
  className = '',
}: {
  variant?: ButtonVariant;
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  className?: string;
}) {
  const { colors } = useTheme();
  const tint = {
    primary: colors.primaryContent,
    soft: colors.baseContent,
    ghost: colors.baseContent,
    error: colors.errorContent,
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: loading }}
      disabled={off}
      onPress={onPress}
      className={`min-h-12 flex-row items-center justify-center gap-2 rounded-field px-6 active:opacity-80 ${surface[variant].box} ${off ? 'opacity-60' : ''} ${className}`}
    >
      {loading ? <ActivityIndicator color={tint} /> : icon ? <Icon name={icon} size={20} color={tint} /> : null}
      <View>
        <Text variant="body" className={`font-sans-medium ${surface[variant].text}`}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
```

- [ ] **Trin 4: `Field`**

`apps/mobile/src/components/ui/field.tsx`:

```tsx
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Text } from './text';

// Felter har en kant og 12px hjørner, så de ikke ligner knapper. Mindst 16px
// tekst (her 17), og fokus er en mørk kant, som i apps/app (components/ui/field.ts).
const kinds = {
  email: { keyboardType: 'email-address', autoComplete: 'email', textContentType: 'emailAddress', autoCapitalize: 'none' },
  password: { secureTextEntry: true, autoComplete: 'current-password', textContentType: 'password', autoCapitalize: 'none' },
  text: {},
} as const;

export function Field({
  label,
  value,
  onChangeText,
  error,
  kind = 'text',
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  kind?: keyof typeof kinds;
  placeholder?: string;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const border = error ? 'border-error' : focused ? 'border-base-content' : 'border-field';
  return (
    <View className="gap-2">
      <Text variant="body" className="font-sans-bold">
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={`${colors.baseContent}99`}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={label}
        className={`min-h-12 rounded-input border bg-base-100 px-3 font-sans text-[17px] text-base-content ${border} ${focused ? 'border-2' : ''}`}
        {...kinds[kind]}
      />
      {error ? (
        <Text variant="bodySm" className="text-error">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
```

- [ ] **Trin 5: `Alert`, `Loading`, `EmptyState`, `BookCard`, `Logo`**

`alert.tsx`:

```tsx
import { View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Icon } from '../icons';
import { Text } from './text';

// Kun fejl (designsystemet: success, warning og info er ikke defineret).
// Blød flade, rød kant, så bred som teksten.
export function Alert({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="alert" className="flex-row items-start gap-2 self-start rounded-box border border-error bg-error/10 px-4 py-3">
      <Icon name="alert" size={20} color={colors.error} />
      <Text variant="bodySm" className="shrink">
        {message}
      </Text>
    </View>
  );
}
```

`loading.tsx`:

```tsx
import { ActivityIndicator, View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Text } from './text';

export function Loading({ label }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="progressbar" className="flex-1 items-center justify-center gap-3">
      <ActivityIndicator size="large" color={colors.primary} />
      {label ? <Text variant="bodySm" muted>{label}</Text> : null}
    </View>
  );
}
```

`empty-state.tsx`:

```tsx
import { View } from 'react-native';
import { Button } from './button';
import { Text } from './text';

export function EmptyState({
  title,
  text,
  actionLabel,
  onAction,
}: {
  title: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View className="items-center gap-3 rounded-box bg-base-200 px-6 py-8">
      <Text variant="h3" className="text-center">{title}</Text>
      <Text muted className="text-center">{text}</Text>
      {actionLabel && onAction ? <Button variant="primary" label={actionLabel} onPress={onAction} className="mt-2" /> : null}
    </View>
  );
}
```

`book-card.tsx`:

```tsx
import { Pressable, View } from 'react-native';
import { Icon } from '../icons';
import { Text } from './text';

// Kortet i biblioteket: titel og teksten fra bookCardSubtitle (@storvify/shared).
// Fladt, ingen skygge. En liste af tekster står på hver sin linje, som på mobil i apps/app.
export function BookCard({
  title,
  subtitle,
  onPress,
}: {
  title: string;
  subtitle: string | string[];
  onPress?: () => void;
}) {
  const lines = Array.isArray(subtitle) ? subtitle : [subtitle];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center gap-4 rounded-box border border-base-300 bg-base-200 p-5 active:opacity-80"
    >
      <View className="flex-1 gap-1">
        <Text variant="h3" numberOfLines={2}>{title}</Text>
        {lines.map((line) => (
          <Text key={line} variant="bodySm" muted>{line}</Text>
        ))}
      </View>
      <Icon name="chevronRight" size={20} />
    </Pressable>
  );
}
```

`logo.tsx` (kopiér først filerne):

```bash
cp apps/app/public/brand/logo/storvify-logo-lys.png apps/mobile/assets/logo-lys.png
cp apps/app/public/brand/logo/storvify-logo-mork.png apps/mobile/assets/logo-mork.png
```

```tsx
import { Image } from 'react-native';
import { useTheme } from '../../lib/theme';

// Den lyse udgave på cream, den mørke i mørkt tema (som apps/app/src/components/ui/logo.tsx).
const sources = {
  light: require('../../../assets/logo-lys.png'),
  dark: require('../../../assets/logo-mork.png'),
};

export function Logo({ className = 'h-10 w-40' }: { className?: string }) {
  const { scheme } = useTheme();
  return <Image source={sources[scheme]} accessibilityLabel="Storvify" resizeMode="contain" className={className} />;
}
```

- [ ] **Trin 6: Oversigtens titel**

Tilføj i `packages/shared/src/i18n/app.da.json` og `app.en.json` (sidst i filen):

```json
"mobile.dev.components": "Komponenter",
```

```json
"mobile.dev.components": "Components",
```

- [ ] **Trin 7: `src/app/dev/komponenter.tsx`**

Skærmen er kun til udviklere og findes kun, når `__DEV__` er sand. Den viser hver komponent med eksisterende tekster som eksempler (fx `login.submit`, `login.errorCredentials`, `books.firstConversation`). Temaet følger telefonen som resten af appen; skift det i simulatoren (`set_appearance`), så ikoner og spinnere følger med.

```tsx
import { appMessages } from '@storvify/shared';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Alert } from '../../components/ui/alert';
import { BookCard } from '../../components/ui/book-card';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Field } from '../../components/ui/field';
import { Loading } from '../../components/ui/loading';
import { Logo } from '../../components/ui/logo';
import { Text } from '../../components/ui/text';

// Alle komponenter i begge temaer, til at holde dem op mod designsystemet.
// Teksterne er eksisterende danske tekster; skærmen findes kun i development builds.
const da = appMessages.da;

export default function Komponenter() {
  const [email, setEmail] = useState('');
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <ScrollView contentContainerClassName="gap-6 px-4 py-16">
        <Text variant="h1">{da['mobile.dev.components']}</Text>
        <Logo />
        <Text variant="label">{da['books.title']}</Text>
        <Text variant="lead">{da['login.lead']}</Text>
        <Text>{da['login.lead']}</Text>
        <Text variant="bodySm" muted>{da['books.firstConversation']}</Text>
        <Button label={da['login.submit']} onPress={() => {}} />
        <Button variant="soft" icon="google" label={da['login.google']} onPress={() => {}} />
        <Button variant="ghost" label={da['books.delete.cancel']} onPress={() => {}} />
        <Button variant="error" label={da['books.delete.confirm']} onPress={() => {}} />
        <Button label={da['login.submitting']} loading onPress={() => {}} />
        <Field label={da['login.email']} kind="email" value={email} onChangeText={setEmail} placeholder={da['login.emailPlaceholder']} />
        <Field label={da['login.password']} kind="password" value="" onChangeText={() => {}} error={da['login.errorCredentials']} />
        <Alert message={da['login.errorGeneric']} />
        <BookCard title={da['books.title']} subtitle={[da['books.bookAndAudio'], da['library.chapterCount.other'].replace('{count}', '6')]} />
        <EmptyState title={da['books.title']} text={da['books.newHint']} actionLabel={da['books.new']} onAction={() => {}} />
        <View className="h-24"><Loading label={da['library.loading']} /></View>
    </ScrollView>
  );
}
```

Findes en nøgle, skærmen bruger, ikke i `app.da.json`, så vælg en anden eksisterende; der laves ingen nye tekster til eksemplerne.

- [ ] **Trin 8: `docs/STYLEGUIDE.md`**

Første afsnit: reglerne gælder også `apps/mobile`. Under "Ikoner": i `apps/mobile` kommer ikonerne fra `lucide-react-native` (streg 1.8) og brandlogoer fra `@expo/vector-icons` gennem `src/components/icons.tsx`, fordi `react-icons` ikke virker i React Native. Nyt afsnit "Mobil": styling med NativeWind og klasserne fra `tailwind.config.js` (samme rollenavne som daisyUI), komponenterne i `src/components/ui`, og oversigten på `/dev/komponenter`.

- [ ] **Trin 9: Verificér**

```bash
pnpm --filter @storvify/shared build
pnpm --filter @storvify/mobile typecheck
pnpm --filter @storvify/mobile lint
```

Åbn `storvify://dev/komponenter` i simulatoren (`open_url`), og tag screenshots i lyst og mørkt. Sammenlign med designsystemets kort for Button, Field, Alert og BookCard. Forventet: knapper uden kant, felter med kant, ingen skygger, koral og turkis aldrig som tekst på cream.

- [ ] **Trin 10: Stop.** Marc committer.

---

### Opgave 7: Session, api, sprog og login med mail

**Filer:**
- Opret: `apps/mobile/src/lib/secure-storage.ts`, `src/lib/supabase.ts`, `src/lib/session.tsx`, `src/lib/api.ts`, `src/i18n/i18n.tsx`, `src/app/(auth)/_layout.tsx`, `src/app/(auth)/login.tsx`, `src/app/(app)/_layout.tsx`, `src/app/(app)/index.tsx`
- Slet: `src/app/index.tsx` (spiken)
- Ændr: `src/app/_layout.tsx`, `apps/mobile/package.json`

**Grænseflader:**
- Forbruger: `translate`, `AppTextKey`, `TextVars`, `Translate`, `LocaleSchema`, `Locale` fra shared; komponenterne fra opgave 6.
- Producerer:
  - `supabase` (supabase-js-klient) i `src/lib/supabase.ts`
  - `api` (`ApiClient`) i `src/lib/api.ts`
  - `SessionProvider` og `useSession(): { session: Session | null; loading: boolean }` i `src/lib/session.tsx`
  - `I18nProvider` og `useI18n(): { locale: Locale; setLocale(l: Locale): void; t: Translate }` i `src/i18n/i18n.tsx`
  - Ruterne `/login` (gruppen `(auth)`) og `/` (gruppen `(app)`).

- [ ] **Trin 1: Pakker**

```bash
pnpm --filter @storvify/mobile add @supabase/supabase-js @tanstack/react-query @storvify/api-client@workspace:* aes-js
pnpm --filter @storvify/mobile add -D @types/aes-js
pnpm --filter @storvify/mobile exec expo install @react-native-async-storage/async-storage expo-crypto expo-localization expo-web-browser
```

- [ ] **Trin 2: `src/lib/secure-storage.ts`**

Supabases mønster til Expo: sessionen er for stor til SecureStore, så den krypteres med AES, og kun nøglen ligger i SecureStore.

```ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as aesjs from 'aes-js';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

// Supabase-sessionen gemt krypteret på enheden. SecureStore har en grænse på
// ca. 2 KB pr. værdi, så den krypterede session ligger i AsyncStorage, og kun
// nøglen ligger i SecureStore (Keychain/Keystore). Mønstret fra Supabases Expo-guide.
async function encrypt(key: string, value: string): Promise<string> {
  const encryptionKey = Crypto.getRandomBytes(32);
  const cipher = new aesjs.ModeOfOperation.ctr(encryptionKey, new aesjs.Counter(1));
  const encrypted = cipher.encrypt(aesjs.utils.utf8.toBytes(value));
  await SecureStore.setItemAsync(key, aesjs.utils.hex.fromBytes(encryptionKey));
  return aesjs.utils.hex.fromBytes(encrypted);
}

async function decrypt(key: string, value: string): Promise<string | null> {
  const keyHex = await SecureStore.getItemAsync(key);
  if (!keyHex) return null;
  const cipher = new aesjs.ModeOfOperation.ctr(aesjs.utils.hex.toBytes(keyHex), new aesjs.Counter(1));
  return aesjs.utils.utf8.fromBytes(cipher.decrypt(aesjs.utils.hex.toBytes(value)));
}

export const secureStorage = {
  async getItem(key: string) {
    const encrypted = await AsyncStorage.getItem(key);
    return encrypted ? decrypt(key, encrypted) : null;
  },
  async setItem(key: string, value: string) {
    await AsyncStorage.setItem(key, await encrypt(key, value));
  },
  async removeItem(key: string) {
    await AsyncStorage.removeItem(key);
    await SecureStore.deleteItemAsync(key);
  },
};
```

- [ ] **Trin 3: `src/lib/supabase.ts`**

```ts
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { ENV } from 'varlock/env';
import { secureStorage } from './secure-storage';

export const supabase = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: secureStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // PKCE, så Apple-login på Android kan bytte en kode til en session.
    flowType: 'pkce',
  },
});

// Tokenet fornyes kun, mens appen er i forgrunden (Supabases Expo-guide).
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
```

- [ ] **Trin 4: `src/lib/api.ts`**

```ts
import { createApiClient } from '@storvify/api-client';
import Constants from 'expo-constants';
import { ENV } from 'varlock/env';
import { supabase } from './supabase';

// I dev er API_URL localhost, som kun virker i iOS-simulatoren. Telefonen og
// Android-emulatoren når api'en på den maskine, Metro kører på.
const devHost = __DEV__ ? Constants.expoConfig?.hostUri?.split(':')[0] : undefined;
const baseUrl = devHost ? ENV.API_URL.replace('localhost', devHost) : ENV.API_URL;

export const api = createApiClient({
  baseUrl,
  getToken: async () => (await supabase.auth.getSession()).data.session?.access_token,
});
```

- [ ] **Trin 5: `src/lib/session.tsx`**

```tsx
import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from './supabase';

type SessionState = { session: Session | null; loading: boolean };

const SessionContext = createContext<SessionState>({ session: null, loading: true });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, loading: true });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setState({ session: data.session, loading: false }));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setState({ session, loading: false }));
    return () => data.subscription.unsubscribe();
  }, []);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  return useContext(SessionContext);
}
```

- [ ] **Trin 6: `src/i18n/i18n.tsx`**

```tsx
import { translate, type AppTextKey, type Locale, type TextVars, type Translate } from '@storvify/shared';
import { getLocales } from 'expo-localization';
import { createContext, useContext, useState, type ReactNode } from 'react';

type I18n = { locale: Locale; setLocale: (locale: Locale) => void; t: Translate };

const I18nContext = createContext<I18n | null>(null);

// Før login kender vi ikke profiles.locale, så telefonens sprog bruges.
// Efter login sætter (app)/_layout sproget fra profilen.
function deviceLocale(): Locale {
  return getLocales()[0]?.languageCode === 'en' ? 'en' : 'da';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(deviceLocale);
  const t = (key: AppTextKey, vars?: TextVars) => translate(locale, key, vars);
  return <I18nContext.Provider value={{ locale, setLocale, t }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n kræver I18nProvider');
  return ctx;
}
```

- [ ] **Trin 7: Rodlayout med providere og beskyttede ruter**

I `src/app/_layout.tsx` fra opgave 5: pak `Stack` ind i `QueryClientProvider` (`new QueryClient()` oprettet én gang uden for komponenten), `ApiClientProvider client={api}`, `I18nProvider` og `SessionProvider`. Skjul splashen, når både fonte er indlæst og `loading` fra `useSession` er falsk (læg det i en indre komponent under `SessionProvider`). Ruterne beskyttes med Expo Routers `Stack.Protected`:

```tsx
<Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
  <Stack.Protected guard={!!session}>
    <Stack.Screen name="(app)" />
  </Stack.Protected>
  <Stack.Protected guard={!session}>
    <Stack.Screen name="(auth)" />
  </Stack.Protected>
  <Stack.Screen name="dev/komponenter" />
</Stack>
```

`src/app/(auth)/_layout.tsx` og `src/app/(app)/_layout.tsx` er begge `<Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }} />`. `(app)/_layout.tsx` sætter desuden sproget fra profilen:

```tsx
import { useProfile } from '@storvify/api-client';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/session';

export default function AppLayout() {
  const { session } = useSession();
  const { data: profile } = useProfile(session!.user.id);
  const { setLocale } = useI18n();

  // Logget ind styrer profiles.locale sproget, som på web.
  useEffect(() => {
    if (profile) setLocale(profile.locale);
  }, [profile, setLocale]);

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }} />;
}
```

`setLocale` fra `useState` er stabil, så effekten kører kun, når profilen skifter.

Slet `src/app/index.tsx` (spiken). Opret en midlertidig `src/app/(app)/index.tsx`, som viser `t('books.title')` og en `Button` med `t('logout')`, der kalder `supabase.auth.signOut()`. Den erstattes i opgave 10.

- [ ] **Trin 8: `src/app/(auth)/login.tsx` med mail**

```tsx
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, View } from 'react-native';
import { ENV } from 'varlock/env';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Field } from '../../components/ui/field';
import { Logo } from '../../components/ui/logo';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';

export default function Login() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setPending(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setPending(false);
    // Sessionen skifter ruten af sig selv (Stack.Protected i _layout).
    if (error) setError(t(error.code === 'invalid_credentials' ? 'login.errorCredentials' : 'login.errorGeneric'));
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView contentContainerClassName="flex-grow justify-center gap-6 px-4 py-16" keyboardShouldPersistTaps="handled">
        <Logo />
        <View className="gap-2">
          <Text variant="h1">{t('login.title')}</Text>
          <Text variant="lead" muted>{t('login.lead')}</Text>
        </View>
        {/* Apple og Google kommer her i opgave 8 og 9, før "eller med mail". */}
        <Text variant="label" muted>{t('login.or')}</Text>
        <Field label={t('login.email')} kind="email" value={email} onChangeText={setEmail} placeholder={t('login.emailPlaceholder')} />
        <Field label={t('login.password')} kind="password" value={password} onChangeText={setPassword} />
        {error ? <Alert message={error} /> : null}
        <Button label={pending ? t('login.submitting') : t('login.submit')} loading={pending} onPress={signIn} />
        {/* Nulstilling sker på web, indtil mobilen selv kan. */}
        <Button variant="ghost" label={t('login.forgot')} onPress={() => Linking.openURL(`${ENV.APP_URL}/login`)} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
```

Tjek i `apps/app/src/pages/auth/login.tsx`, hvordan fejlkoden afgør teksten, og brug samme regel. Afviger den fra `error.code === 'invalid_credentials'`, så brug appens.

- [ ] **Trin 9: Verificér**

```bash
pnpm --filter @storvify/mobile typecheck
pnpm --filter @storvify/mobile lint
```

Byg en development build (`pnpm --filter @storvify/mobile ios`), start api'en lokalt (`pnpm dev`), og log ind med en testkonto fra projektets seed (`packages/db`) eller en, Marc giver i chatten. Ingen rigtige adgangskoder. Forventet: forkert adgangskode viser `login.errorCredentials`; rigtig adgangskode går til den midlertidige biblioteksskærm; luk og åbn appen, og man er stadig logget ind; Log ud går tilbage til login. Screenshots af login og fejl.

- [ ] **Trin 10: Stop.** Marc committer.

---

### Opgave 8: Log ind med Apple

Kræver manuelt punkt 1, 2 og 5 (Apple).

**Filer:**
- Opret: `apps/mobile/src/components/auth/apple-button.tsx`
- Ændr: `apps/mobile/src/app/(auth)/login.tsx`

**Grænseflader:**
- Forbruger: `supabase` fra opgave 7, `Button` fra opgave 6.
- Producerer: `AppleButton({ onError }: { onError: (message: string) => void })`.

- [ ] **Trin 1: `apple-button.tsx`**

```tsx
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../lib/theme';
import { Button } from '../ui/button';

// iOS: Apples egen knap og native login (krav i App Store). Supabase tjekker,
// at id-tokenets nonce er hash'en af det rå nonce, vi sender med.
// Android: Apple findes ikke native, så login sker i browseren med PKCE og
// kommer tilbage på storvify://auth.
export function AppleButton({ onError }: { onError: (message: string) => void }) {
  const { t } = useI18n();
  const { scheme } = useTheme();

  async function signInIos() {
    try {
      const rawNonce = Crypto.randomUUID();
      const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });
      if (!credential.identityToken) throw new Error('Intet id-token fra Apple');
      const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken, nonce: rawNonce });
      if (error) throw error;
    } catch (e) {
      if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
      onError(t('login.errorGeneric'));
    }
  }

  async function signInAndroid() {
    const redirectTo = Linking.createURL('auth');
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'apple', options: { redirectTo, skipBrowserRedirect: true } });
    if (error || !data.url) return onError(t('login.errorGeneric'));
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') return;
    const code = Linking.parse(result.url).queryParams?.code;
    if (typeof code !== 'string') return onError(t('login.errorGeneric'));
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) onError(t('login.errorGeneric'));
  }

  if (Platform.OS === 'ios') {
    return (
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={scheme === 'dark' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={32}
        style={{ height: 48 }}
        onPress={signInIos}
      />
    );
  }
  return <Button variant="soft" icon="apple" label={t('login.apple')} onPress={signInAndroid} />;
}
```

Apples knap skriver selv "Fortsæt med Apple" på telefonens sprog; det er Apples krav, og derfor bruges `login.apple` kun på Android.

- [ ] **Trin 2: Ind på login-skærmen**

I `login.tsx`: erstat kommentaren om Apple og Google med `<AppleButton onError={setError} />` lige før `login.or`-teksten.

- [ ] **Trin 3: Verificér**

```bash
pnpm --filter @storvify/mobile typecheck
pnpm --filter @storvify/mobile lint
```

Byg development build igen (native modul). iOS-simulatoren skal være logget ind med et Apple-id (Indstillinger), ellers testes trinnet på Marcs iPhone med en EAS development build (`eas build --profile development --platform ios`). Forventet: login med Apple går til biblioteket; annullér viser ingen fejl. På Android-emulatoren åbner browseren Apples side og vender tilbage logget ind. Kan Apple-login ikke testes, så skriv det i rapporten; trinnet er ikke verificeret før.

- [ ] **Trin 4: Stop.** Marc committer.

---

### Opgave 9: Log ind med Google

Kræver manuelt punkt 1, 3, 4 og 5 (Google).

**Filer:**
- Opret: `apps/mobile/src/components/auth/google-button.tsx`
- Ændr: `apps/mobile/src/app/(auth)/login.tsx`

**Grænseflader:**
- Forbruger: `supabase`, `Button`, `ENV.GOOGLE_WEB_CLIENT_ID`, `ENV.GOOGLE_IOS_CLIENT_ID`.
- Producerer: `GoogleButton({ onError }: { onError: (message: string) => void })`.

- [ ] **Trin 1: `google-button.tsx`**

```tsx
import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import { ENV } from 'varlock/env';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';
import { Button } from '../ui/button';

// webClientId giver et id-token, Supabase kan godkende; iosClientId er appens
// egen klient. "Skip nonce check" er slået til i Supabase, fordi Googles
// iOS-SDK sætter et nonce, vi ikke kender (docs/DEPLOYMENT.md, "Mobilappen").
GoogleSignin.configure({ webClientId: ENV.GOOGLE_WEB_CLIENT_ID, iosClientId: ENV.GOOGLE_IOS_CLIENT_ID });

export function GoogleButton({ onError }: { onError: (message: string) => void }) {
  const { t } = useI18n();

  async function signIn() {
    try {
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      if (response.type !== 'success') return;
      const token = response.data.idToken;
      if (!token) throw new Error('Intet id-token fra Google');
      const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token });
      if (error) throw error;
    } catch (e) {
      if (isErrorWithCode(e) && e.code === statusCodes.IN_PROGRESS) return;
      onError(t('login.errorGeneric'));
    }
  }

  return <Button variant="soft" icon="google" label={t('login.google')} onPress={signIn} />;
}
```

API'et ovenfor er v13+ (`response.type`, `response.data.idToken`). Tjek mod README'en for den installerede version (`node_modules/@react-native-google-signin/google-signin/README.md` eller deres docs), før koden skrives.

- [ ] **Trin 2: Ind på login-skærmen**

I `login.tsx`: `<GoogleButton onError={setError} />` lige efter `<AppleButton … />`. Rækkefølgen er som på web: Apple, Google, "eller med mail".

- [ ] **Trin 3: Verificér**

```bash
pnpm --filter @storvify/mobile typecheck
pnpm --filter @storvify/mobile lint
```

Byg development build igen. Forventet: login med Google på iOS-simulatoren og Android-emulatoren (emulatoren skal have Google Play og en Google-konto) går til biblioteket. Samme Google-konto som på web giver samme bøger. Kan det ikke testes, så skriv det i rapporten.

**Åbent punkt at nævne i rapporten:** Google-knappen bruger et ensfarvet G fra Font Awesome. Tjek Googles retningslinjer for knappen, før appen sendes til review. Web bruger det farvede G.

- [ ] **Trin 4: Stop.** Marc committer.

---

### Opgave 10: Biblioteket og log ud

**Filer:**
- Ændr: `apps/mobile/src/app/(app)/index.tsx`, `packages/shared/src/i18n/app.da.json`, `app.en.json`

**Grænseflader:**
- Forbruger: `useBooks` fra `@storvify/api-client`, `bookCardSubtitle` fra shared, `BookCard`, `EmptyState`, `Loading`, `Alert`, `Button`, `Text`, `useI18n`, `useSession`, `supabase`.

- [ ] **Trin 1: Tekster til tom tilstand**

`app.da.json`:

```json
"mobile.libraryEmpty.title": "Ingen bøger endnu",
"mobile.libraryEmpty.text": "Begynd din første bog på my.storvify.com. Den kommer frem her, så snart den er oprettet.",
"mobile.libraryEmpty.action": "Åbn my.storvify.com",
```

`app.en.json`:

```json
"mobile.libraryEmpty.title": "No books yet",
"mobile.libraryEmpty.text": "Start your first book at my.storvify.com. It will show up here as soon as it is created.",
"mobile.libraryEmpty.action": "Open my.storvify.com",
```

Byg shared igen: `pnpm --filter @storvify/shared build`.

- [ ] **Trin 2: `src/app/(app)/index.tsx`**

```tsx
import { useBooks } from '@storvify/api-client';
import { bookCardSubtitle } from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { FlatList, Linking, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ENV } from 'varlock/env';
import { Alert } from '../../components/ui/alert';
import { BookCard } from '../../components/ui/book-card';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';

export default function Library() {
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { data: books, isPending, error, refetch, isRefetching } = useBooks();

  async function signOut() {
    await supabase.auth.signOut();
    queryClient.clear();
  }

  if (isPending) return <Loading label={t('library.loading')} />;

  return (
    <FlatList
      data={books ?? []}
      keyExtractor={(book) => book.id}
      contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
      contentContainerClassName="gap-4 px-4"
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
      ListHeaderComponent={
        <View className="gap-4 pb-2">
          <Text variant="h1">{t('books.title')}</Text>
          {error ? <Alert message={t('library.error')} /> : null}
        </View>
      }
      ListEmptyComponent={
        error ? null : (
          <EmptyState
            title={t('mobile.libraryEmpty.title')}
            text={t('mobile.libraryEmpty.text')}
            actionLabel={t('mobile.libraryEmpty.action')}
            onAction={() => Linking.openURL(ENV.APP_URL)}
          />
        )
      }
      // Et tryk på en bog gør intet endnu (spec: "Skærme").
      renderItem={({ item }) => <BookCard title={item.title} subtitle={bookCardSubtitle(item, t, locale)} />}
      ListFooterComponent={<Button variant="ghost" icon="logOut" label={t('logout')} onPress={signOut} className="mt-4" />}
    />
  );
}
```

- [ ] **Trin 3: Verificér**

```bash
pnpm --filter @storvify/shared build
pnpm --filter @storvify/mobile typecheck
pnpm --filter @storvify/mobile lint
```

I simulatoren: log ind med en konto med bøger og en uden. Forventet: bøgerne med samme undertekst som i biblioteket på `localhost:5173` (sammenlign side om side), tom tilstand for kontoen uden bøger, træk ned genindlæser, Log ud går til login. En konto med `profiles.locale = 'en'` viser engelske tekster efter login. Screenshots i lyst og mørkt.

- [ ] **Trin 4: Stop.** Marc committer.

---

### Opgave 11: Slutverifikation og docs

**Filer:**
- Ændr: `docs/ARCHITECTURE.md`

- [ ] **Trin 1: `docs/ARCHITECTURE.md`**

- Tabellen: ny række `apps/mobile` | "Expo-app (iOS og Android): login og bibliotek. Deler tekster, tokens og api-client med `apps/app`, ikke UI" | "App Store og Google Play".
- Fjern "Senere: `apps/mobile` (Expo)." og ret "senere `mobile`" til `mobile` under "Hvem må kalde hvem".
- Under "Stack" en linje **Mobil:** Expo SDK 58, Expo Router, NativeWind 4.2 (Tailwind 3), Supabase Auth med Apple og Google via id-token, EAS Build.

- [ ] **Trin 2: Hele monorepoet**

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm turbo run build --filter='!@storvify/web' --filter='!@storvify/app' --filter='!@storvify/admin'
pnpm --filter @storvify/app build
```

Forventet: alt grønt. Fejler `pnpm --filter @storvify/app build` uden Infisical-adgang, så skriv det.

- [ ] **Trin 3: Hele flowet på begge platforme**

iOS-simulatoren og Android-emulatoren: log ind med mail, Apple og Google, se biblioteket, log ud. `pnpm e2e` mod det lokale dev-setup. Screenshots af login, bibliotek og `/dev/komponenter` i begge temaer sendes til Marc.

- [ ] **Trin 4: Rapport**

Skriv, hvad der er verificeret, og hvad der ikke er (fx Apple på Android, hvis det ikke kunne testes). Nævn de åbne punkter: dobbelte farveværdier i `apps/app/src/index.css`, Google-knappens logo, og at #27 stadig mangler EAS Update og Sentry.

- [ ] **Trin 5: Stop.** Marc committer.
