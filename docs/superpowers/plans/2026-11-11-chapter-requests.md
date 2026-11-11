# Ønsker om ændringer i gennemlæsningen (#17) – implementeringsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Brugeren kan bede om en ændring i et kapitel (indtalt eller skrevet), Jev vælger handling og afsnit, Opus omskriver dem, og brugeren beholder eller fortryder forslaget før godkendelsen.

**Architecture:** Ny tabel `chapter_requests` og nye kald i `apps/api/src/chapters`. Et job på en ny kø `chapter-requests` i workeren transskriberer, router med Jev, omskriver med Opus og tjekker med 5a/5b. Kapitelsiden i `apps/app` viser feltet, ventetiden og forslaget.

**Tech Stack:** NestJS, BullMQ, Drizzle (Postgres/Supabase), zod, Anthropic SDK, TypeSafe Jev, ElevenLabs Scribe, React + TanStack Query, daisyUI.

**Spec:** `docs/superpowers/specs/2026-11-11-chapter-requests-design.md`

## Global Constraints

- Kommentarer, commit-beskeder og docs på dansk. UI-tekst kun i `apps/app/src/i18n/da.json` og `en.json`.
- Al forretningslogik i `apps/api`. AI-kald kun i `apps/worker`.
- Hemmelige nøgler kun i api/worker. Ingen nye nøgler.
- Jevs tærskel: 0,7. Under den gættes der ikke (`unclear`).
- Ingen nye eller slettede afsnit: kun eksisterende afsnits-id'er må ændres.
- Tests: én pr. regel, mod adfærd (PGlite som i `apps/api/src/books/books.test.ts`).
- Bliv på `main`. Commit efter hver opgave.
- Stemmen først: teksterne siger "fortæl"/"sig" før "skriv".

## Filer

| Fil | Ansvar |
| --- | --- |
| `packages/shared/src/chapters.ts` | Status, handling, schemaer for ønsker, `request` på kapitlet |
| `packages/shared/src/queues.ts` | Kø `chapterRequests` og `ChapterRequestJobSchema` |
| `packages/db/src/schema/chapters.ts` | Tabellen `chapter_requests` |
| `packages/db/drizzle/0025_chapter_requests.sql` | Migration (genereret) |
| `apps/api/src/chapters/chapters.service.ts` | Opret, behold, fortryd, godkend-regel, `request` i `get` |
| `apps/api/src/chapters/chapters.controller.ts` | Ruterne |
| `apps/api/src/chapters/chapters.module.ts` | Køen |
| `apps/api/src/chapters/chapters.test.ts` | Reglerne |
| `apps/worker/src/transcription/scribe.ts` | Fælles Scribe-kald og pris |
| `apps/worker/src/ai/jev.ts` | `routeRequest` |
| `apps/worker/src/ai/review.ts` | `rewriteForRequest`, `factCheck` med ekstra kilder |
| `packages/prompts/src/book-review.ts`, `registry.ts` | Prompten `chapter-request` v1 |
| `apps/worker/src/requests/*` | Processor og modul |
| `packages/api-client/src/client.ts`, `hooks.tsx` | Kald og hooks |
| `apps/app/src/routes/review.tsx`, `apps/app/src/components/chapter-request.tsx` | UI |
| `docs/*.md` | Pipeline, story flow, retention |

---

### Task 1: Delte typer, kø og tabel

**Files:**
- Modify: `packages/shared/src/chapters.ts`, `packages/shared/src/queues.ts`
- Modify: `packages/db/src/schema/chapters.ts`
- Create: `packages/db/drizzle/0025_chapter_requests.sql` (via `drizzle-kit generate`)

**Interfaces – Produces:**
- `ChapterRequestStatusSchema` (`pending|proposed|kept|discarded|unclear|failed`), `OPEN_REQUEST_STATUSES`
- `ChapterRequestActionSchema` (`shorten|expand|tone|facts`)
- `CreateChapterRequestSchema` `{ wish }`, `SaveAudioRequestSchema` `{ durationMs }`
- `ChapterRequestSchema` `{ id, status, action, wish, paragraphs: {id,text}[] }`; `BookChapterSchema.request: ChapterRequest | null`
- `QUEUES.chapterRequests = 'chapter-requests'`, `ChapterRequestJobSchema { requestId }`
- Drizzle-tabellen `chapterRequests`

- [ ] **Step 1: Shared-schemaer** i `chapters.ts`:

```ts
/** Et ønske om en ændring i ét kapitel (docs/BOOK_PIPELINE.md, "Gennemlæsning og lås"). */
export const ChapterRequestStatusSchema = z.enum([
  'pending', 'proposed', 'kept', 'discarded', 'unclear', 'failed',
]);
export type ChapterRequestStatus = z.infer<typeof ChapterRequestStatusSchema>;
/** Et åbent ønske: i gang eller venter på Behold/Fortryd. Højst ét pr. kapitel. */
export const OPEN_REQUEST_STATUSES = ['pending', 'proposed'] as const satisfies ChapterRequestStatus[];

export const ChapterRequestActionSchema = z.enum(['shorten', 'expand', 'tone', 'facts']);
export type ChapterRequestAction = z.infer<typeof ChapterRequestActionSchema>;

export const MAX_WISH_CHARS = 1000;
export const CreateChapterRequestSchema = z.object({
  wish: z.string().trim().min(1).max(MAX_WISH_CHARS),
});
export type CreateChapterRequest = z.infer<typeof CreateChapterRequestSchema>;
export const SaveAudioRequestSchema = z.object({
  durationMs: z.coerce.number().int().min(1).max(MAX_ANSWER_SECONDS * 1000),
});
export type SaveAudioRequest = z.infer<typeof SaveAudioRequestSchema>;

export const ChapterRequestSchema = z.object({
  id: z.uuid(),
  status: ChapterRequestStatusSchema,
  action: ChapterRequestActionSchema.nullable(),
  wish: z.string().nullable(),
  // Kun de ændrede afsnit, med samme id'er som kapitlet.
  paragraphs: z.array(z.object({ id: z.string(), text: z.string() })),
});
export type ChapterRequest = z.infer<typeof ChapterRequestSchema>;
```

og `request: ChapterRequestSchema.nullable()` på `BookChapterSchema`. `MAX_ANSWER_SECONDS` importeres fra `./interview`.

- [ ] **Step 2: Kø** i `queues.ts`: `chapterRequests: 'chapter-requests'` i `QUEUES` og

```ts
export const ChapterRequestJobSchema = z.object({ requestId: z.uuid() });
export type ChapterRequestJob = z.infer<typeof ChapterRequestJobSchema>;
```

- [ ] **Step 3: Tabel** i `packages/db/src/schema/chapters.ts`:

```ts
export const chapterRequests = pgTable(
  'chapter_requests',
  {
    id: uuid().primaryKey().defaultRandom(),
    chapterId: uuid().notNull().references(() => bookChapters.id, { onDelete: 'cascade' }),
    input: text().$type<'text' | 'audio'>().notNull(),
    wish: text(),
    audioPath: text(),
    audioDurationMs: integer(),
    status: text().$type<ChapterRequestStatus>().notNull().default('pending'),
    action: text().$type<ChapterRequestAction>(),
    paragraphs: jsonb().$type<Paragraph[]>(),
    issues: jsonb().$type<ChapterIssue[]>().notNull().default([]),
    baseVersion: integer().notNull(),
    error: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('chapter_requests_input_check', oneOf('input', ['text', 'audio'])),
    check('chapter_requests_status_check', oneOf('status', ChapterRequestStatusSchema.options)),
    check('chapter_requests_action_check', oneOf('action', ChapterRequestActionSchema.options)),
    uniqueIndex('chapter_requests_open_unique')
      .on(t.chapterId)
      .where(sql.raw(`status in (${OPEN_REQUEST_STATUSES.map((s) => `'${s}'`).join(', ')})`)),
  ],
).enableRLS();
```

- [ ] **Step 4: Generér migration:** `pnpm -F @storvify/db generate --name chapter_requests`. Forventet: `0025_chapter_requests.sql` med `CREATE TABLE "chapter_requests"`, de tre checks, det partielle indeks og `ENABLE ROW LEVEL SECURITY`.

- [ ] **Step 5: Typecheck:** `pnpm -F @storvify/shared -F @storvify/db typecheck` og `pnpm -F @storvify/shared -F @storvify/db build`. Forventet: grønt.

- [ ] **Step 6: Commit** `Ønsker om ændringer: tabel, typer og kø (#17)`.

---

### Task 2: Api – ønsker, behold, fortryd og godkendelse

**Files:**
- Create: `apps/api/src/chapters/chapters.test.ts`
- Modify: `chapters.service.ts`, `chapters.controller.ts`, `chapters.module.ts`

**Interfaces:**
- Consumes: alt fra Task 1.
- Produces (HTTP, `index` er 0-baseret som `book_chapters.index`):
  - `POST /books/:id/chapters/:index/requests` body `{ wish }` → `ChapterRequest`
  - `POST /books/:id/chapters/:index/requests/audio?durationMs=` rå lyd → `ChapterRequest`
  - `POST /books/:id/chapters/requests/:requestId/keep` → `BookChapters`
  - `POST /books/:id/chapters/requests/:requestId/discard` → `BookChapters`
  - Service: `createRequest(userId, bookId, index, input)`, `createAudioRequest(userId, bookId, index, input, mimeType, audio)`, `keep(userId, bookId, requestId)`, `discard(userId, bookId, requestId)`.

- [ ] **Step 1: Skriv testene** (PGlite som `books.test.ts`). Opsætning: bog via `BooksService.create`, en `book_writings`-række med `status: 'written'`, ét kapitel med afsnit `p1` og `p2`, en kø-mock `{ add: vi.fn() }`. Tests:
  1. ønske på en andens bog → `NotFoundException`
  2. nyt ønske, mens et er åbent → `ConflictException`
  3. låst kapitel → `ConflictException`
  4. behold efter kapitlet er ændret (version hævet) → `ConflictException`, kapitlet uændret, ønsket `discarded`
  5. behold skriver `p2` ind og lader `p1` være, version 2, ønsket `kept`
  6. godkend, mens et ønske er åbent → `ConflictException`

- [ ] **Step 2: Kør:** `pnpm -F @storvify/api test chapters` → FAIL (metoderne findes ikke).

- [ ] **Step 3: Implementér** i `ChaptersService`:
  - Konstruktør: `@InjectQueue(QUEUES.chapterRequests) private readonly queue: Queue<ChapterRequestJob>`. Storage-klienten oprettes dovent (getter), så testene ikke rører `ENV`.
  - `get`: hent det seneste ønske pr. kapitel (`order by created_at desc`) og læg det på `request`.
  - `openChapter(userId, bookId, index)`: `get` (ejerskab → 404), kræv `status === 'written'` (409), find kapitlet (404), afvis `locked_at` (409), afvis åbent ønske (409).
  - `createRequest`: indsæt `{ chapterId, input: 'text', wish, baseVersion }`, læg jobbet med `jobId: request.id`, `attempts: 3`, `backoff: exponential 30 s`, `removeOnComplete: true`. Unik-fejl `23505` → 409.
  - `createAudioRequest`: upload til `AUDIO_BUCKET` på `${bookId}/requests/${id}.${ext}`, indsæt med `input: 'audio'`, `audioPath`, `audioDurationMs`; ved fejl i insert fjernes filen.
  - `keep`: i en transaktion; kræv `proposed`; er `version !== baseVersion`, sæt `discarded` og kast 409; ellers flet afsnittene ind på id, erstat fund for ændrede afsnit og længdefundet med ønskets, `wordCount` med `countWords`, `version + 1` (med `where version = baseVersion`), og sæt ønsket `kept`.
  - `discard`: kræv `proposed` (eller `unclear`/`failed`, så feltet kan ryddes), sæt `discarded`.
  - `approve`: kast 409, hvis et kapitel har et åbent ønske.

- [ ] **Step 4: Controller og modul:** ruterne ovenfor med `ParseIntPipe` for `index`, `ParseUUIDPipe` for id'er, `ZodValidationPipe` for body/query, og samme lydtjek som `InterviewController.saveAudio`. Modulet registrerer køen `QUEUES.chapterRequests`.

- [ ] **Step 5: Kør:** `pnpm -F @storvify/api test` → PASS. `pnpm -F @storvify/api typecheck` → grønt.

- [ ] **Step 6: Commit** `Api: ønsker om ændringer i et kapitel, behold og fortryd (#17)`.

---

### Task 3: Worker – transskription, Jev, Opus og tjek

**Files:**
- Create: `apps/worker/src/transcription/scribe.ts`, `apps/worker/src/requests/chapter-request.processor.ts`, `apps/worker/src/requests/requests.module.ts`
- Modify: `transcription.processor.ts`, `ai/jev.ts`, `ai/review.ts`, `packages/prompts/src/book-review.ts`, `packages/prompts/src/registry.ts`, `worker.module.ts`

**Interfaces – Produces:**
- `transcribe(audio: Blob, filename: string, language: Locale): Promise<string>`, `scribeCost(durationMs: number | null): string`, `SCRIBE_MODEL`
- `routeRequest(hooks, { narrator, wish, paragraphs: {id,text}[] }): Promise<{ action; paragraphIds } | null>` (null = under tærsklen)
- `rewriteForRequest(hooks, { locale, context, brief, paragraphs, action, wish, targets, facts }): Promise<Paragraph[]>` – hele kapitlet med de omskrevne afsnit sat ind
- `factCheck(..., extra?: { label: string; text: string }[])`
- Prompt `chapter-request` v1 (da/en) med vars `{ brief, chapter, action, wish, targets }`

- [ ] **Step 1: Scribe:** flyt kaldet fra `TranscriptionProcessor` til `scribe.ts` (uændret adfærd), og lad processoren bruge `transcribe` og `scribeCost`.
- [ ] **Step 2: Jev:** `routeRequest` med `choice` for handlingen og `noul` pr. afsnit i ét `systemOne`-kald; log som `chapter_request_route`; returnér null, hvis handlingens sandsynlighed < 0,7 eller intet afsnit > 0,7.
- [ ] **Step 3: Prompt** `chapter-request` v1 på da og en, registreret i `registry.ts`. Opus får skrivebriefen, kapitlet, handlingen, ønsket og målafsnittene, må kun bruge fakta, svar og ønsket, og returnerer de samme afsnit.
- [ ] **Step 4: `rewriteForRequest`** i `review.ts`, som bygger på `parse` og `applyRevisions` (kun tilladte id'er). Log som `chapter_request_rewrite`. `factCheck` får en valgfri `extra`, der lægges til hver påstands kilder.
- [ ] **Step 5: Processor** på `QUEUES.chapterRequests`: gør intet, hvis ønsket ikke er `pending`; transskribér og slet lyden ved lyd; route (null → `unclear`); omskriv; 5a med ønsket i `answers`, så navne og årstal fra ønsket kendes; 5b med ønsket som ekstra kilde; gem `paragraphs` (kun ændrede), `action`, `issues` og `proposed`. Ved sidste fejl (`isFinalFailure`): `failed` med grunden, og lyden slettes.
- [ ] **Step 6: Modul** registreret i `WorkerModule`.
- [ ] **Step 7:** `pnpm -F @storvify/prompts -F @storvify/worker typecheck` og `build` → grønt.
- [ ] **Step 8: Commit** `Worker: Jev vælger, Opus omskriver ønsker om ændringer (#17)`.

---

### Task 4: Appen – "Bed om en ændring"

**Files:**
- Modify: `packages/api-client/src/client.ts`, `hooks.tsx`
- Create: `apps/app/src/components/chapter-request.tsx`
- Modify: `apps/app/src/routes/review.tsx`, `apps/app/src/i18n/da.json`, `en.json`

**Interfaces:**
- Client: `books.createRequest(id, index, input)`, `books.createAudioRequest(id, index, input, audio)`, `books.keepRequest(id, requestId)`, `books.discardRequest(id, requestId)`
- Hooks: `useCreateChapterRequest(id, index)` (lyd eller tekst), `useKeepRequest(id)`, `useDiscardRequest(id)`. `useBookChapters` spørger igen hvert 3. sekund, mens et ønske er `pending`.

- [ ] **Step 1:** Kald og hooks. Mutationerne genhenter `chapters`, og `keep`/`discard` sætter svaret direkte.
- [ ] **Step 2:** `ChapterRequestPanel` med tilstandene uden ønske (optag eller skriv, som i Fortæl frit), `pending`, `proposed` (Behold/Fortryd), `unclear` og `failed`.
- [ ] **Step 3:** Kapitelsiden viser forslagets afsnit i stedet for de gamle og fremhæver dem, når ønsket er `proposed`. Panelet vises kun, når teksten ikke er låst.
- [ ] **Step 4:** Oversigten slår "Godkend bogen" fra med en forklaring, mens et ønske er åbent.
- [ ] **Step 5:** Tekster i da/en.
- [ ] **Step 6:** `pnpm -F @storvify/api-client -F @storvify/app typecheck` og `build` → grønt.
- [ ] **Step 7: Commit** `App: bed om en ændring i et kapitel (#17)`.

---

### Task 5: Docs og samlet verifikation

- [ ] **Step 1:** `docs/BOOK_PIPELINE.md` ("Gennemlæsning og lås" og "Hvor Jev bruges"), `docs/STORY_FLOW.md` (review-punktet), `docs/RETENTION.md` (to rækker fra spec'en).
- [ ] **Step 2:** `pnpm typecheck`, `pnpm build` og `pnpm test` i roden → grønt.
- [ ] **Step 3:** Kør migrationen lokalt, hvis udviklingsdatabasen kan nås, og tjek kapitelsiden i browseren med et ønske sat direkte i databasen.
- [ ] **Step 4: Commit** `Docs: ønsker om ændringer er bygget (#17)`.
