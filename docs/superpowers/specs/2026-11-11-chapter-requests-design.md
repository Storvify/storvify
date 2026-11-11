# Ønsker om ændringer i gennemlæsningen (#17)

Spec, 11. nov. 2026. Bygger på "Gennemlæsning og lås" i
`docs/BOOK_PIPELINE.md` og `/books/:id/review` i `docs/STORY_FLOW.md`.

## Mål

Brugeren læser et kapitel og beder om en ændring ("gør det kortere", "det var
1965, ikke 1964"). Jev afgør, hvad ønsket er, og hvilke afsnit det rører.
Opus omskriver kun dem. Brugeren ser forslaget og vælger Behold eller
Fortryd, før bogen godkendes og låses.

## Beslutninger

| Spørgsmål | Valg |
| --- | --- |
| Hvordan ses ændringen? | Som et forslag ved siden af kapitlet. Kapitlet ændres først ved "Behold" |
| Hvor gives ønsket? | På kapitelsiden `/books/:id/review/:nr`, og det gælder kun det kapitel |
| Input | Indtal eller skriv. Lyd transskriberes med Scribe |
| "Ret fakta" | Ønsket tæller som en kilde. Story bible ændres ikke |
| Afsnit | Opus omskriver eksisterende afsnit. Ingen nye eller slettede afsnit, så id'erne holder til lyd og PDF |
| Tjek | Kodetjek (5a) og faktatjek (5b) på de ændrede afsnit. Ingen dommer (5c) og ingen rettelsesrunder (5d) |
| Godkendelse | "Godkend bogen" afvises, mens et ønske er i gang eller venter på svar |

## Data: `chapter_requests`

Ny tabel. Hænger på kapitlet med `on delete cascade`, og kapitlet hænger på
bogen. RLS slået til uden policies, som `book_chapters`.

| Kolonne | Type | Betyder |
| --- | --- | --- |
| `id` | uuid | |
| `chapter_id` | uuid → `book_chapters.id`, cascade | |
| `input` | `text` \| `audio` | Hvordan ønsket kom ind |
| `wish` | text, null | Ønsket. Null, til lyden er transskriberet |
| `audio_path` | text, null | Lyden i bucket `audio`, indtil den er transskriberet |
| `audio_duration_ms` | integer, null | Til prisen i `ai_usage` |
| `status` | se nedenfor | |
| `action` | `shorten` \| `expand` \| `tone` \| `facts`, null | Jevs valg |
| `paragraphs` | jsonb `Paragraph[]`, null | De foreslåede afsnit, kun dem der er ændret |
| `issues` | jsonb `ChapterIssue[]`, default `[]` | Fund fra 5a og 5b på forslaget |
| `base_version` | integer | `book_chapters.version`, da ønsket blev sendt |
| `error` | text, null | Grunden ved `failed` (ingen indhold) |
| `created_at`, `updated_at` | | |

**Status:** `pending` (i køen eller i gang) → `proposed` → `kept` eller
`discarded`. Derudover `unclear` (Jev var usikker) og `failed` (fejl eller
loftet pr. bog). `unclear`, `failed`, `kept` og `discarded` er afsluttede.
Status og handling defineres som zod-enums i `packages/shared`, og
check-constraints i skemaet bygger på dem (`oneOf`), som `book_writings`.

**Regler, håndhævet i api'en:**

- Højst ét åbent ønske (`pending` eller `proposed`) pr. kapitel. Et nyt
  ønske afvises med 409. Et partielt unikt indeks på `chapter_id`, hvor
  status er åben, sikrer det også ved samtidige kald.
- Et låst kapitel (`locked_at` sat) afviser ønsker med 409.
- "Behold" kræver `status = proposed` og `book_chapters.version =
  base_version`. Ellers 409, og ønsket sættes til `discarded`.
- "Behold" skriver de foreslåede afsnit ind i `content` på de samme id'er,
  hæver `version`, genberegner `word_count` og erstatter fundene for de
  ændrede afsnit i `book_chapters.issues` med forslagets.

Migrationen er rent additiv (ny tabel), så den kræver ikke udvid og træk
sammen.

## Api (`apps/api/src/chapters`)

| Kald | Gør |
| --- | --- |
| `GET /books/:id/chapters` | Som nu, og hvert kapitel får `request`: det seneste ønske (id, status, wish, action, paragraphs), eller null |
| `POST /books/:id/chapters/:nr/requests` | Body `{ wish }` (1-1000 tegn). Opretter ønsket og lægger et job |
| `POST /books/:id/chapters/:nr/requests/audio` | Rå lyd som body, samme typer og grænse som interviewets lydsvar. Gemmes i bucket `audio`, opretter ønsket og lægger et job |
| `POST /books/:id/chapters/requests/:requestId/keep` | Behold forslaget |
| `POST /books/:id/chapters/requests/:requestId/discard` | Fortryd forslaget |
| `POST /books/:id/chapters/approve` | Som nu, men afviser med 409, hvis et ønske er åbent |

Alle kald går gennem `BooksService.get(userId, bookId)`, så en andens bog
giver 404. Bogen skal have `book_writings.status = written`.

Schemaerne til body og svar ligger i `packages/shared` og bruges af både
api'en og `packages/api-client`.

## Worker: jobbet `chapter-request`

Nyt job på køen `writing` (`ChapterRequestJobSchema` med `requestId` i
`packages/shared`). Jobbet er idempotent: det gør intet, hvis ønsket ikke
længere er `pending`.

1. **Transskription.** Er `input = audio` og `wish` null: download lyden,
   transskribér med Scribe på bogens sprog (samme kald som
   `TranscriptionProcessor`, flyttes til en fælles funktion), gem `wish`,
   slet lyden fra Storage og sæt `audio_path` null. Prisen logges som
   `chapter_request_transcription`.
2. **Jev vælger** (ny funktion i `apps/worker/src/ai/jev.ts`). Ét kald med
   kapitlets afsnit og ønsket i state:
   - `choice` for handlingen: forkort, uddyb, ret tone, ret fakta.
   - `noul` pr. afsnit: "Skal dette afsnit ændres for at opfylde ønsket?"
   - Er handlingens sandsynlighed under 0,7, eller er intet afsnit over
     0,7: `status = unclear`, og jobbet stopper. Ingen gæt.
   - Logges som `chapter_request_route`.
3. **Opus omskriver** de valgte afsnit med en ny prompt `chapter-request` v1
   (da og en) i `packages/prompts/src/book-review.ts`. Den får skrivebriefen,
   kapitlet, handlingen, ønsket og de afsnit, der skal ændres. Den må kun
   bruge fakta, svarene og ønsket. Den returnerer de samme afsnit (id, tekst,
   fakta-labels) i struktureret output, og afsnit, den ikke måtte ændre,
   kasseres som i `applyRevisions`. Logges som `chapter_request_rewrite`.
4. **Tjek** de ændrede afsnit:
   - 5a: `chapterCodeCheck` på hele kapitlet med forslaget sat ind, og ønsket
     lagt til `knownText` og `sources`, så et nyt årstal eller navn fra
     ønsket ikke bliver et fund. Kun fund på de ændrede afsnit og
     længdefundet gemmes.
   - 5b: `factCheck` med ønsket som ekstra kilde (label "Ønske"/"Request").
   - Fundene gemmes i `issues` og vises ikke til brugeren i v1, ligesom
     kapitlernes egne fund.
5. Gem `paragraphs`, `action` og `status = proposed`.

Alle AI-kald går gennem `bookAiHooks`, så de tæller med i loftet pr. bog.
Rammes loftet, eller fejler jobbet efter sidste forsøg: `status = failed`
med grunden i `error`, og lyden slettes, hvis den stadig findes.

## Appen (`apps/app`)

På kapitelsiden `/books/:id/review/:nr`, når bogen ikke er låst:

- **Intet åbent ønske:** knappen "Bed om en ændring" åbner et felt med
  optageknappen fra interviewet (`RecordingCard`/`RecordingPanel`) og et
  tekstfelt. "Send" sender lyd eller tekst.
- **`pending`:** "Vi skriver kapitlet om …" med spinner. Siden spørger igen
  hvert 3. sekund (`refetchInterval` på `useBookChapters`, kun mens et ønske
  er `pending`).
- **`proposed`:** kapitlet vises med de nye afsnit sat ind og fremhævet, og
  knapperne "Behold" og "Fortryd" i bunden. "Behold" og "Fortryd" kalder
  api'en og henter kapitlerne igen.
- **`unclear`:** "Vi forstod ikke helt, hvad du gerne vil have ændret. Prøv
  at sige det lidt mere præcist", og feltet er åbent igen.
- **`failed`:** en kort fejl og mulighed for at prøve igen.

På oversigten `/books/:id/review` er "Godkend bogen" slået fra med en kort
forklaring, mens et kapitel har et åbent ønske.

Hooks og kald (`useChapterRequest`, `useKeepRequest`, `useDiscardRequest`)
ligger i `packages/api-client`. Alle tekster står i oversættelsesfilerne (da
og en). Teksterne siger "fortæl" eller "sig" før "skriv", fordi stemmen er
først.

## Data og levetid (`docs/RETENTION.md`)

En ny række i "Bogens data" i samme ændring:

| Data | Hvor | Lever til | Slettes af |
| --- | --- | --- | --- |
| Ønsker om ændringer | `chapter_requests` | Så længe bogen findes. Ønsket er en kilde for de afsnit, der blev beholdt | Cascade med kapitlet og bogen |
| Lyd fra ønsker | Storage `audio` | Til den er transskriberet, senest 7 dage | Jobbet lige efter transskription. Retention-jobbet efter 7 dage, da det rydder hele bucket'en efter alder |

De fem spørgsmål:
1. Formål: at ændre et kapitel efter brugerens ønske og spore, hvor ny viden
   kom fra.
2. Levetid: så længe bogen findes. Lyden: til transskriptionen.
3. Følger bogen via kapitlet (cascade).
4. Tredjeparter: ElevenLabs får lyden (Scribe), Jev og Anthropic får ønsket
   og kapitlets tekst. Ingen nye leverandører.
5. Ved lås: forslag, der ikke er taget stilling til, kan ikke findes, fordi
   godkendelsen afvises, mens et ønske er åbent. Fund (`issues`) på ønsker
   ryddes ved lås sammen med kapitlernes fund, når den oprydning bygges.

## Tests

Én test pr. regel, mod api'en som i den eksisterende test for adgang til en
andens bog:

1. Et ønske på en andens bog giver 404.
2. Et nyt ønske afvises, mens et andet er åbent på samme kapitel.
3. Et låst kapitel afviser ønsker.
4. "Behold" afvises, når kapitlet er ændret siden ønsket (version), og
   kapitlet er uændret bagefter.
5. "Behold" skriver forslagets afsnit ind og lader de andre afsnit være.
6. Godkendelse afvises, mens et ønske er åbent.
7. Workeren: under Jevs tærskel bliver ønsket `unclear` uden et Opus-kald
   (Jev mockes).

Typecheck og build skal være grønne. Ingen af AI-kaldene køres mod den
rigtige API i denne ændring. Et ønske kan prøves med eval-scriptet bagefter.

## Docs, der opdateres

- `docs/BOOK_PIPELINE.md`, "Gennemlæsning og lås": hvad der er bygget.
- `docs/STORY_FLOW.md`: "Bed om en ændring" er bygget.
- `docs/RETENTION.md`: rækkerne ovenfor.

## Ikke med

- Ønsker på tværs af kapitler eller fra oversigten.
- Nye eller slettede afsnit.
- Ændringer i story bible.
- Dommer og rettelsesrunder på ønsker.
- Ønsker efter låsen ("Redigering efter låsen" og genindspilning).
- Visning af fund til brugeren.
