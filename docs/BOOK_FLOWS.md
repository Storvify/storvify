# Bogflows

Hvordan en bog bestemmer, hvilke trin, sider og komponenter brugeren møder.
Analyse og forslag. Skridt 1-4 under **Rækkefølge** er bygget. Skærmene i dag står i
`docs/STORY_FLOW.md`, AI-delen i `docs/BOOK_PIPELINE.md`.

## Hvorfor

I dag har alle bøger samme flow: opsætning → storyflow → interview. Det
holder ikke ret længe:

- **Fortæl frit** (`docs/STORY_FLOW.md`) har ingen emneliste og intet
  interview, men minder og taletid.
- **Kærlighedshistorie** har to fortællere, **mindebog** handler om en anden og
  har flere fortællere, **godnathistorie** er fiktion med sin egen pipeline.
- **Gavemodtagere** springer trin over.

Spørgsmålet er ikke, om flowet bliver forskelligt fra bog til bog, men hvor
reglen for det skal stå.

## Nuværende struktur

Viden om "hvad slags bog er det" ligger i dag seks steder:

| Hvor | Hvad | Problem, når flows bliver forskellige |
| --- | --- | --- |
| `BookTemplateIdSchema` (`@storvify/shared`) | Bogtypernes id | Kun id'er, ingen egenskaber (fortællere, om sig selv eller en anden, status) |
| `BookTemplate` (`@storvify/prompts`) | Navn og emneliste | Blander indhold (spørgsmål) med struktur. Alle typer antages at have emner |
| `SETUP_STEPS` (`@storvify/shared`) | Opsætningens trin | Én liste for alle bøger |
| `BOOK_STAGES` og `bookProgress` (`@storvify/shared`) | Synlige trin og procent | Én liste og hardcodede vægte for alle bøger |
| `router.tsx`, `story.tsx`, `interview.tsx` (`apps/app`) | Ruter og skærme | Faste ruter. Hver side laver sin egen "er du det rigtige sted"-redirect |
| `interview_messages.topic_key` (`packages/db`) | Svar hører til et emne | `not null`: et minde uden emne kan ikke gemmes |

Desuden:

- **Skabelonen er ikke låst til bogen.** `books.template` gemmer kun id'et, og
  `getTemplate` giver altid nyeste version. Ændres emnelisten, ændres den også
  for bøger, der er halvt fortalt.
- **Gamle apps knækker på nye trin.** `progress.stage` er en zod-enum. Sender
  api'en et nyt trin, fejler parse i en App Store-build, der er måneder gammel.
- **`Book.templateId` er `z.string()`**, mens `CreateBook` bruger enum'en. To
  sandheder om samme felt.

Det, der allerede er godt og skal bevares: reglerne ligger i `@storvify/shared`
og udregnes i api'en, og opsætningens svar er jsonb pr. trin med eget
zod-skema. Det er den rigtige retning, den skal bare gælde hele flowet.

## Forslag

### Bogtype og metode

- **Bogtype** (`one-chapter`, `life-story`, `legacy`, `free`, senere flere):
  *hvad* bogen handler om. Det eneste, brugeren vælger.
- **Metode** (`guided`, `free`): *hvordan* materialet samles. Følger af
  bogtypen og vælges ikke (besluttet 5. nov. 2026). De tre første er guidede,
  `free` (Fortæl frit) er fri.

Flowet følger af metoden, ikke af bogtypen, så en ny bogtype med en
eksisterende metode ikke kræver et nyt flow. Skal en guidet bogtype senere
også kunne fortælles frit, er det en ændring i `TEMPLATE_METHODS`.

### Én bogdefinition som kilde til sandhed

Hver bogtype og hver metode beskrives som data i `@storvify/shared`. Ingen
prompttekst her, kun struktur, så app, api, worker og senere mobil kan bruge
den:

```ts
// packages/shared/src/flow.ts (forkortet)
export const StoryMethodSchema = z.enum(['guided', 'free']);

const TEMPLATE_METHODS: Record<BookTemplateId, StoryMethod> = {
  'one-chapter': 'guided', 'life-story': 'guided', legacy: 'guided', free: 'free',
};

// Hvert trin har én definition: vægt, hvis tur det er, og hvilke metoder det hører til.
export const STAGES: Record<BookStage, StageDefinition> = {
  setup: { weight: 5, actor: 'user' },
  interview: { weight: 45, actor: 'user', methods: ['guided'] },
  memories: { weight: 45, actor: 'user', methods: ['free'] },
  writing: { weight: 15, actor: 'storvify' },
  // ...
};

/** Bogens trin i rækkefølge. Den eneste funktion, der kender reglerne. */
export function resolveFlow(book: { method: StoryMethod }): BookStage[];
```

- Vægtene normaliseres til 100 ud fra de trin, bogen faktisk har.

Senere, når der er noget, der bruger det:

- Egenskaber frem for `if (templateId === 'legacy')`. En komponent spørger
  "har bogen flere fortællere?", ikke "er det en kærlighedshistorie?". En ny
  bogtype med samme egenskaber virker så uden kodeændringer i appen.
- `status: 'live' | 'beta' | 'later'` erstatter særlister som
  `LATER_QUESTION_CATEGORIES`. Opsætningen viser kun `live`, admin viser alle.
- Gavemodtagerens flow uden opsætning kan stadig nå 100, fordi vægtene
  normaliseres.
- Opsætningens trin hører også til definitionen: `narrators` eller
  `recipient` kun for de typer, der skal bruge dem.

`@storvify/prompts` beholder indholdet: emner, ledende spørgsmål og
skriveprompts pr. bogtype og version. Struktur i `shared`, tekst i `prompts`.

### Api'en bestemmer, appen viser

Api'en sender flowet med hver bog, så appen aldrig selv udleder det:

```ts
book.flow     // ['setup', 'memories', 'facts', ...]: bogens trin i rækkefølge
book.progress // { stage, percent, actor }, udregnet fra flow
```

I appen står ét register, der kobler trin til skærm:

```ts
// apps/app/src/lib/stages.ts (forkortet)
const stagePaths = {
  setup: (book) => `/books/${book.id}/setup/${book.setupStep ?? 'type'}`,
  interview: (book) => `/books/${book.id}/story`,
  memories: (book) => `/books/${book.id}/memories`,
  // ...
} satisfies Record<BookStage, (book: Book) => string>;
```

- `satisfies Record<BookStage, …>` gør, at TypeScript fejler, hvis et nyt trin
  ikke har en skærm.
- **Én indgang:** `/books/:id` sender til bogens aktuelle trin. Står man på
  den forkerte side, sender siden dertil i stedet for at regne ud, hvor man
  skal hen.
- **Storyflowet** ("Overblik") tegner sin rejse fra `book.flow` i stedet
  for den faste `BOOK_STAGES`.
- **Ukendt trin:** appen parser trin med fallback (`.catch('unknown')`) og
  viser "Opdater appen" i stedet for at fejle. Det gælder både `flow` og
  `progress.stage`.

### Lås bogen til sin version

Skemaændringer udvides og trækkes sammen (PROJECT.md), så det sker i flere
migrationer:

- `books.template_version`. Bogen bruger altid den version,
  den blev startet med. Nye emner gælder kun nye bøger.
- `interview_messages.topic_key` bliver nullable, så et minde i Fortæl frit
  er en række uden emne. Upload og transskription genbruges uændret.
- Versionen er stadig låst, selvom "Livshistorie" fra version 4 kan skifte
  mellem to måder at fortælle på (`TopicShape`): begge emnekataloger hører
  til den samme version, og måden står sammen med bogens emner, ikke i
  versionen (`docs/STORY_FLOW.md`, "To måder at fortælle på"). Måden er ikke
  en metode: begge er guidede.

### Hvorfor i kode og ikke i databasen

Definitionerne kunne ligge i en tabel og redigeres i admin. Det anbefales
ikke nu: et nyt trin kræver altid en ny skærm, og den kommer med en build
alligevel. I kode er definitionerne typede, versionerede i git og testbare.
Indhold, der ændres ofte uden ny kode (spørgsmålsbanken), ligger allerede i
databasen og bliver der.

## Rækkefølge

1. ✅ **Bogdefinition uden ny adfærd.** Bygget: `packages/shared/src/flow.ts`
   har `StoryMethodSchema`, trinene, `STAGES` med vægt og hvis tur det er, og
   `resolveFlow`. `bookProgress` udregner procenten ud fra vægtene i bogens
   flow, normaliseret til 100. Samme procent som før.
2. ✅ **Api'en sender `flow`, appen bruger registret.** Bygget: `book.flow`
   er bogens trin fra `resolveFlow`. `apps/app/src/lib/stages.ts` kobler hvert
   trin til en side, og `/books/:id` (`routes/book-entry.tsx`) sender til det
   aktuelle trin. Trin parses med `SentBookStageSchema`, så et ukendt trin
   bliver `unknown`, og appen viser "Opdater appen". Rejsen i storyflowet
   tegnes fra `flow`. Registret peger på sider, ikke komponenter, fordi
   opsætning, storyflow og interview har egne ruter. Biblioteket bruger
   stadig `status` til bøger efter interviewet, indtil statusserne følger
   målflowet. `pnpm test` (vitest i `@storvify/shared`) er nyt.
3. ✅ **Lås versionen.** Bygget: `books.template_version` (migration 0013,
   standard 1 for de eksisterende), sendt som `book.templateVersion`.
   `getTemplate(id, version)` kræver nu versionen, så en glemt version er en
   typefejl og ikke en bog, der skifter emner. Nye bøger bruger
   `getLatestTemplate`. Ingen test: reglen håndhæves af typen, og en test
   kræver en version 2, som ikke findes endnu.
4. ✅ **Fortæl frit.** Bygget som fjerde bogtype `free` med metoden `free`:
   `storyMethod` og `TEMPLATE_METHODS` i `flow.ts`, trinnet `memories` i
   stedet for `interview`, siden `/books/:id/memories`, nullable `topic_key`
   (migration 0013). Intet ekstra opsætningstrin og ingen `books.method`,
   fordi metoden følger af bogtypen. Detaljer i `docs/STORY_FLOW.md`.

Trin 1-3 er oprydning, der gør trin 4 og de senere bogtyper til "tilføj en
definition og en skærm" i stedet for nye `if`'er spredt over app og api.

## Tests

Én test pr. regel (PROJECT.md):

- `resolveFlow` giver et gyldigt flow for hver kombination af bogtype og
  metode, typen tillader.
- Procenten går aldrig baglæns og er 100 præcis, når bogen er klar.
- En bog fortsætter med sin skabelonversion, når en nyere findes.

## Åbent

- Skal `status: 'beta'` kunne slås til for enkelte brugere?
- Hvor kommer gavekonteksten ind i `resolveFlow`, når indløsning er bygget?
