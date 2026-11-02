# Story flow

Vejen fra første login til en færdig bog, set fra brugeren: skærme, ruter,
data og hvordan vi måler, hvor langt bogen er. AI-delen (interview, story
bible, skrivning) står i `docs/BOOK_PIPELINE.md`, forretningsreglerne i
`docs/DOMAIN.md`.

Flowet bliver lavet om undervejs. Det, der står under **Bygget**, er sandheden
for koden i dag. Det, der står under **Plan**, er et udkast og ikke besluttet.

## Bygget

### Forløb

```
login / opret konto
  → /welcome            navn og fødselsdag (kun første gang, påkrævet)
  → /books/create       opsætning, trin 1: bogtype
  → /books/:id/setup/voice   opsætning, trin 2: stemme
  → /                   overblikket (indtil interviewet findes)
```

- **`/welcome`** ligger i samme ramme som login (`AuthShell`), så den føles som
  sidste trin af tilmeldingen. Fornavnet er udfyldt fra Google eller Apple,
  hvis vi har det. Der er ingen vej udenom, kun "Log ud".
- **`RequireProfile`** står om alle sider bag login. Mangler navn eller
  fødselsdag (`isProfileComplete`), sendes brugeren til `/welcome`, uanset
  hvilken adresse der åbnes.
- **Opsætningen** er i fuld skærm uden header (designet "Storvify -
  Start/StoryFlow"). Første trin har ingen tilbagepil. Fra senere trin kan man
  gå tilbage til et klaret trin, men ikke springe frem.
- **"Ny bog"** i headeren og på overblikket går til `/books/create`.

### Hvornår bogen oprettes

Bogen oprettes, når første trin (bogtype) er klaret, ikke når flowet åbnes.
Ellers ville hvert klik på "Ny bog" efterlade en tom bog. Derefter står bogens
id og trinnet i URL'en, så flowet kan genoptages fra overblikket ("Fortsæt
hvor du slap").

Indtil bogtyperne vises, oprettes alle bøger med skabelonen `life-story`.
Titlen er skabelonens navn på brugerens sprog, og bogens sprog er
`profiles.locale`.

### Data

| Hvor | Felt | Betydning |
| --- | --- | --- |
| `profiles` | `name`, `birth_date` | Udfyldes på `/welcome`. Mindst `MIN_AGE` (13) år |
| `books` | `setup_step` | Næste trin i opsætningen, `null` når den er færdig |
| `book_access` | række med `role = creator` | Oprettes sammen med bogen. Styrer hvem der ser den |

Reglerne ligger i `@storvify/shared`, så app, api og senere mobil bruger de
samme: `UpdateProfileSchema`, `isProfileComplete`, `SETUP_STEPS`,
`nextSetupStep` og `bookProgress`.

### Api

| Kald | Gør |
| --- | --- |
| `GET /me`, `PATCH /me` | Læser og gemmer navn og fødselsdag |
| `GET /books`, `GET /books/:id` | Kun bøger med adgang i `book_access` |
| `POST /books` | Opretter bogen med første trin klaret |
| `POST /books/:id/setup` | Markerer et trin som klaret. Idempotent |

Alle kræver Supabase-token (`AuthGuard`).

### Fremskridt

Api'en sender `progress` med hver bog: `stage` (hvilket synligt trin),
`percent` (0-100) og `actor` (`user` = din tur, `storvify` = vi arbejder).
Appen udregner intet selv.

Regler for procenten:

- Den viser det, brugeren oplever, ikke de interne job.
- Hvert synligt trin har en vægt, så procenten afspejler tid og arbejde for
  brugeren. Inde i et trin bevæger den sig, når noget kan måles (fx trin i
  opsætningen, dækkede emner i interviewet).
- Den går aldrig baglæns og bliver først 100, når bogen er klar.

I dag findes kun opsætningen. Den vejer 5 %, så **5 % er loftet**, indtil de
næste trin får deres vægt i `bookProgress`.

## Plan (udkast)

Rækkefølge og vægte er et første bud og skal justeres, når trinene bygges.

| Trin | Statusser | Vægt | Hvis tur | Måles inde i trinnet |
| --- | --- | --- | --- | --- |
| Opsætning | `draft` | 5 % | Din | Trin i flowet |
| Mini-guide | | 0 % | Din | |
| Interview | `interviewing` | 45 % | Din | `completeness` (andel dækkede emner) |
| Fakta | `facts_review` | 5 % | Din | |
| Disposition | `outline_review` | 5 % | Din | |
| Skrivning | `writing` | 15 % | Vores | Kapitler skrevet |
| Gennemlæsning | `text_review` | 15 % | Din | |
| Stemme | `voice_setup`, `voicing` | 10 % | Begge | Kapitler indtalt |
| Klar | `ready` | = 100 % | | |

- **Mini-guide i stedet for smagsprøve.** Efter opsætningen viser en kort guide,
  hvordan interviewet og bogen bliver til, så brugeren ved, hvad der venter.
  Smagsprøven fra `docs/DOMAIN.md` er ikke en del af flowet nu. Hvordan og om
  den kommer tilbage, er ikke afklaret.
- **Statusserne** i `packages/shared/src/status.ts` er stadig stilladset
  (`draft, interviewing, writing, ...`). De skiftes til målflowet, når de
  enkelte trin bygges. Check-constrainten udvides først og strammes i en
  senere migration.
- **Gavemodtagere** har en betalt bog og springer de trin over, der ikke gælder
  dem. Procenten starter så højere.

## Åbne spørgsmål

- Skal bogtypen kunne skiftes, efter bogen er oprettet?
- Hvad sker der med en bog, hvis opsætning aldrig bliver færdig?
- Hvor i flowet hører betaling hjemme, når smagsprøven ikke er der?
