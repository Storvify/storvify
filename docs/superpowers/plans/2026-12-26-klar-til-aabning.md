# Klar til åbning: byggeplan

> **For den, der bygger (også Claude):** brug `superpowers:executing-plans`, og
> tag én opgave ad gangen. Trinene har flueben (`- [ ]`). **Claude committer
> aldrig** (PROJECT.md): hver opgave slutter med et stop, hvor Marc committer.
> Arbejd på `develop`, ingen worktrees.

**Mål:** Storvify kan åbne for betalende kunder om 2-4 uger.

**Løsning:** Et afvist afsnit gemmes på kapitlets lydrække, og kapitlet læses op uden
det. Forslaget til ny tekst genbruger `chapter_requests`. De to gavebeviser er
`extra_pages` 0 og 10, som api'en allerede tager imod.

**Teknik:** NestJS, BullMQ, Drizzle, React, Expo, Next, vitest med PGlite.

**Spec:** `docs/superpowers/specs/2026-12-26-klar-til-aabning-design.md`

Koden herunder er skrevet ud fra repoet 26. dec. 2026, men er ikke kørt.

## Regler for alle opgaver

- Udvikling og produktion deler database. **Vis SQL'en til Marc, og få et ja, før
  `pnpm migrate` køres** (`packages/db/CLAUDE.md`).
- Ingen betaling og ingen oplæsning hos ElevenLabs uden Marcs ja.
- Al tekst til brugeren ligger i da/en-filer. Den må ikke antyde, at brugeren
  skriver bogen.
- Logs og mails til support indeholder kun id'er og tal, aldrig bogens tekst.
- Arbejdskopien har mange ændringer, der ikke er committet. **Marc committer dem før
  opgave 1**, så hver opgave kan ses for sig.
- Efter hver opgave: `pnpm typecheck && pnpm lint` og de nævnte tests.

## Rækkefølge

| # | Opgave | Indsats | Afhænger af |
|---|---|---|---|
| 1 | Løfter, der passer | S | Intet |
| 2 | Data til afviste afsnit | S | Ja til migrationen |
| 3 | Oplæsningen fortsætter | M | 2 |
| 4 | Forslag og mail til kunden | S | 3 |
| 5 | Kunden godkender eller springer over | M | 4 |
| 6 | "Prøv igen" i admin | S | 2 |
| 7 | Mail om smagsprøven | S | Intet |
| 8 | To gavebeviser | M | Intet |
| 9 | Lydeksemplet | S + optagelse | En fortæller og et samtykke |
| 10 | Prøve før åbning | S | Alt |

S er under en dag, M er 1-5 dage. **Find fortælleren til opgave 9 nu**, for den
venter på et menneske og ikke på kode.

---

## Opgave 1: Løfter, der passer

**Filer:** `apps/web/lib/content.ts`, `apps/web/components/site-header.tsx`,
`how-page.tsx`, `listen-page.tsx`, `price-page.tsx`, `apps/web/lib/pricing.ts`,
`apps/app/src/pages/book/sample.tsx`, `apps/app/src/components/book/book-menu.tsx`,
`apps/mobile/src/features/sample/unlock.tsx`,
`packages/shared/src/i18n/app.da.json` og `app.en.json`

- [x] Fjern `download` fra `BENEFITS` i `sample.tsx` og `unlock.tsx` og punktet
  `download` i `book-menu.tsx`. Fjern nøgler og ikoner, som ingen bruger bagefter.
- [x] Ret teksterne i `content.ts`, og oversæt dem i den engelske del:

| Sted (dansk) | Ny tekst |
|---|---|
| `:129` | `Kapitel 3 af 5 · Læst op med din stemme` |
| `:150` | `Godkend først` |
| `:378` | `Når du har fortalt, foreslår Storvify en længde. Du vælger den, når du køber bogen.` |
| `:390` | `Du opretter en konto og begynder, når det passer dig. Du betaler med kort, når du har læst og hørt begyndelsen.` |
| `:424` | `Når du har læst og hørt begyndelsen af din bog. Resten bliver skrevet, når du har betalt.` |
| `:434` | `Du har 14 dages fortrydelsesret. Beder du os gå i gang med bogen med det samme, bortfalder den, når vi går i gang. Det bekræfter du ved købet.` |
| `:264` | `Gavebeviset gælder i 3 år. Er det ikke indløst, kan du skrive til os om at få pengene tilbage.` |

- [x] Ret `continue.readyEyebrow` til "Dit første kapitel er klar" og "Your first
  chapter is ready".
- [x] Flyt `exampleAudioSrc` fra `listen-page.tsx` til `content.ts` som
  `export const exampleAudioSrc: string | null = null;`. Vis kun `listen` i
  `site-header.tsx` og de to links i `how-page.tsx`, når den er sat. Siden får en 404
  med `notFound()`, så længe den er `null`.
- Abonnementet bliver på prissiden (Marc, 26. dec. 2026), fordi det skal sættes i gang
  snart. Det får sin egen spec og plan. Pladsholderen om, hvad der er med
  (`library.monthly.body`), skal udfyldes før åbning.
- [ ] Marc får svarene om fortrydelse og ubrugt gave læst af en jurist.

**Tjek:** `grep -nE "'\[" apps/web/lib/content.ts` viser kun teksterne på
eksempelsiden, som er skjult til opgave 9. `pnpm build`, og se forsiden, prissiden,
gavesiden og smagsprøven på mobil og computer.

**Stop: Marc committer.**

## Opgave 2: Data til afviste afsnit

**Filer:** `packages/db/src/schema/audio.ts`, `chapters.ts`,
`packages/shared/src/admin-customers.ts`, `apps/admin/src/components/customer-parts.tsx`
(logens link til en bog går til kunden), ny migration, `docs/RETENTION.md`

**Giver videre:** `chapterAudio.blockedParagraphIds: string[]`,
`chapterAudio.blockCount: number`, `chapterRequests.audioBlocked: boolean`,
`AdminAction 'audio_retried'`, `AdminTarget 'book'`, `AdminActionArea 'book'`

- [x] Tilføj i `chapterAudio`:

```ts
// Afsnit, ElevenLabs har afvist, og som venter på brugeren. Rækken er 'failed'
// imens, og storage_path er kapitlet læst op uden dem.
blockedParagraphIds: jsonb().$type<string[]>().notNull().default([]),
// Hvor mange gange kapitlet er blevet afvist. Anden gang hjælper support.
blockCount: integer().notNull().default(0),
```

- [x] Tilføj i `chapterRequests`:

```ts
// Lavet af oplæsningen og ikke af brugeren: et forslag til afviste afsnit.
audioBlocked: boolean().notNull().default(false),
```

- [x] Tilføj `audio_retried` til `AdminActionSchema`, `book` til
  `AdminTargetSchema` og `AdminActionAreaSchema`, og `audio_retried: 'book'` til
  `ADMIN_ACTION_AREA`. Tilføj teksterne i admins `da.json` og `en.json`.
- [x] Kør `pnpm -F @storvify/db generate --name=audio_blocked`. SQL'en må kun tilføje
  tre kolonner og skifte de to checks på `admin_actions`.
- [x] Ret rækkerne "Kapitlernes lyd (hele bogen læst op)" og "Ønsker om ændringer" i `docs/RETENTION.md`.
- [x] **Vis SQL'en til Marc. Kør først `pnpm migrate` efter et ja.**

**Stop: Marc committer.**

## Opgave 3: Oplæsningen fortsætter

**Filer:** `apps/worker/src/audio/elevenlabs.ts`, `book-voicing.ts`,
`audio.module.ts`, `apps/worker/package.json`
**Test:** `apps/worker/src/audio/book-voicing.test.ts` (ny)

**Giver videre:** `class TextRejectedError extends Error`; en `chapter_requests`-række
med `audioBlocked = true` og et job på `QUEUES.chapterRequests`

- [x] Tilføj `@electric-sql/pglite` (0.5.16) og `drizzle-kit` (^0.31.11) som
  devDependencies i worker, samme versioner som i api.
- [x] Skriv testen. Databasen sættes op som i
  `apps/api/src/book-audio/book-audio.test.ts`. `./elevenlabs`, `./mp3`,
  `../supabase/supabase`, `../mail/mail`, `../mail/book-mail` og `varlock/env`
  erstattes med `vi.mock`. Bogen har seks kapitler med to afsnit. `speak` kaster
  `TextRejectedError`, når teksten indeholder "AFVIST", som står i ét afsnit i
  kapitel 3.

```ts
it('et afvist afsnit stopper ikke resten af bogen', async () => {
  await voicing.run(job);

  const rows = await audioRows(); // sorteret efter kapitel
  expect(rows.map((row) => row.status)).toEqual(['ready', 'ready', 'failed', 'ready', 'ready', 'ready']);
  expect(rows[2]).toMatchObject({ blockedParagraphIds: ['p2'], blockCount: 1 });
  expect(rows[2]!.storagePath).not.toBeNull();
  expect(await db.select().from(chapterRequests)).toMatchObject([{ audioBlocked: true, status: 'pending' }]);
  expect((await bookRow()).status).toBe('generating_audio');
  expect(sendBookMail).not.toHaveBeenCalled();
});

it('en midlertidig fejl i ét kapitel stopper ikke de næste, og et nyt forsøg laver kun det', async () => {
  speakFailsOnceIn('Kapitel 2');
  await expect(voicing.run(job)).rejects.toThrow();
  expect((await audioRows()).filter((row) => row.status === 'ready')).toHaveLength(5);
  await voicing.run(job);
  expect((await bookRow()).status).toBe('ready');
  expect(sendBookMail).toHaveBeenCalledTimes(1);
});

it('afvises den nye tekst også, får support besked i stedet for et nyt forslag', async () => {
  await setBlockCount(3, 1);
  await voicing.run(job);
  expect(await db.select().from(chapterRequests)).toEqual([]);
  expect(sendMail).toHaveBeenCalledTimes(1);
});
```

- [x] Kør `pnpm -F @storvify/worker test`. De tre tests skal fejle.
- [x] I `elevenlabs.ts`:

```ts
/** ElevenLabs vil ikke læse teksten op. Et nyt forsøg med samme tekst hjælper ikke. */
export class TextRejectedError extends Error {}

// i speak():
if (!response.ok) {
  const body = await response.text();
  const message = `Text to speech failed with ${response.status}: ${body}`;
  if (response.status === 403 && body.includes('content_against_policy')) throw new TextRejectedError(message);
  throw new Error(message);
}
```

- [x] I `book-voicing.ts`: læs `blockedParagraphIds`, `blockCount` og
  `bookChapters.version` med i forespørgslen, flyt den til `load(bookId)`, og lad
  `run` køre, til intet venter. Et kapitel, kunden godkender imens, kommer så med.

```ts
const waits = (row: Row) => row.status !== 'ready' && row.blockedParagraphIds.length === 0;

let rows = await this.load(bookId);
if (rows.length === 0) return;
try {
  while (rows.some(waits)) {
    await this.voicePending(bookId, rows);
    rows = await this.load(bookId);
  }
} catch (err) {
  if (isFinalFailure(job, err)) await this.fail(bookId, err);
  throw err;
}
// Et afvist afsnit venter på brugeren, så bogen er ikke klar endnu.
if (rows.some((row) => row.status !== 'ready')) return;
const [finished] = await this.db
  .update(books)
  .set({ status: 'ready' })
  .where(and(eq(books.id, bookId), ne(books.status, 'ready')))
  .returning({ id: books.id });
// Kun den kørsel, der gør bogen færdig, sender mailen.
if (finished) await sendBookMail(this.db, bookId, 'ready');
```

- [x] `voicePending` regner loftet ud, vælger stemmen som i dag og tager hvert kapitel
  for sig:

```ts
const length = (row: Row) => audioSegments(row).reduce((sum, segment) => sum + segment.text.length, 0);
// Et afvist kapitel læses op igen, så loftet hæves med dets længde hver gang.
const budget = audioBudget(rows.reduce((sum, row) => sum + length(row) * (1 + row.blockCount), 0));

let failure: unknown;
for (const chapter of rows.filter(waits)) {
  try {
    await this.voiceChapter(bookId, chapter, voiceId, budget);
  } catch (err) {
    if (err instanceof UnrecoverableError) throw err;
    failure ??= err;
  }
}
if (failure) throw failure;
```

- [x] I `voiceChapter`: kald `speak` gennem `speakSegment`. Er svaret `null`, spring
  segmentet over, og husk afsnittets id.

```ts
// Afvises et afsnit, kan det være teksten før eller efter, der er problemet.
private async speakSegment(voiceId: string, text: string, context: SpeakContext) {
  try {
    return await speak(voiceId, text, context);
  } catch (err) {
    if (!(err instanceof TextRejectedError)) throw err;
  }
  try {
    return await speak(voiceId, text);
  } catch (err) {
    if (err instanceof TextRejectedError) return null;
    throw err;
  }
}
```

  `SpeakContext` er typen på tredje argument til `speak` og eksporteres fra
  `elevenlabs.ts`. Er alle kapitlets afsnit afvist, og har det flere end ét, kastes
  `new Error('Every paragraph was rejected')`. Er kun titlen afvist, bliver kapitlet
  `ready`, og support får en mail med bogens og kapitlets id.
- [x] Når der er afviste afsnit, uploades lyden uden dem. Rækken og ønsket gemmes i én
  transaktion:

```ts
await tx.update(chapterAudio).set({
  status: 'failed', storagePath: path, durationMs, words,
  blockedParagraphIds: blocked, blockCount: chapter.blockCount + 1, error: 'content_against_policy',
}).where(eq(chapterAudio.id, chapter.rowId));
if (chapter.blockCount === 0) {
  await tx.insert(chapterRequests).values({
    id: requestId, chapterId: chapter.chapterId, input: 'text', wish: '',
    audioBlocked: true, baseVersion: chapter.version,
  });
}
```

  Bagefter: første gang lægges jobbet på `QUEUES.chapterRequests` med samme
  indstillinger som `ChaptersService.insertRequest`. Anden gang får support en mail
  med bogens og kapitlets id. Registrér køen i `audio.module.ts`.
- [x] `fail` må kun ramme kapitler uden afviste afsnit. Tilføj betingelsen
  ``sql`${chapterAudio.blockedParagraphIds} = '[]'::jsonb` ``.
- [x] Kør testene igen. Alle skal være grønne.

**Stop: Marc committer.**

## Opgave 4: Forslag og mail til kunden

**Filer:** `apps/worker/src/requests/chapter-request.processor.ts`,
`apps/worker/src/mail/book-mail-content.ts`, `i18n/da.json`, `i18n/en.json`,
`apps/api/src/chapters/chapters.service.ts`
**Test:** `apps/api/src/chapters/chapters.test.ts`

- [x] I processoren: et ønske med `audioBlocked` spørger ikke Jev. Afsnittene er
  kapitlets `blockedParagraphIds`, handlingen er `tone`, og ønsket er:

```ts
const SOFTEN: Record<Locale, string> = {
  da: 'Oplæsningen kan ikke læse afsnittet op, som det står. Fortæl det samme mere nænsomt og uden grove eller voldsomme detaljer. Behold alle fakta, og find ikke på noget.',
  en: 'The narration cannot read the paragraph as it stands. Tell the same thing more gently, without graphic details. Keep every fact, and do not invent anything.',
};
```

- [x] Når forslaget er gemt, eller sidste forsøg fejler, sendes mailen `blocked`, men
  kun hvis opdateringen ramte en række. Uden forslag kan kunden stadig rette selv.
- [x] Tilføj `blocked` til `BookMail` og teksterne:

| Nøgle | Dansk |
|---|---|
| `blocked.subject` | `Ét afsnit i "{title}" venter på dig` |
| `blocked.kicker` | `Din lydbog er næsten klar` |
| `blocked.title` | `Ét afsnit kunne ikke læses op` |
| `blocked.lead` | `Hej {name}. Vi har et forslag til, hvordan det kan siges i stedet. Du bestemmer, om det skal bruges.` |
| `blocked.button` | `Se forslaget` |
| `blocked.note` | `Du kan også springe afsnittet over i lydbogen. Det bliver stående i bogen.` |
| `blocked.text` | Samme indhold som ren tekst med `{url}` |

- [x] `ChaptersService.get` skal se bort fra ønsker med `audioBlocked`, ellers dukker
  forslaget op i den låste gennemlæsning. Skriv først testen: indsæt et ønske med
  `audioBlocked: true`, og forvent `request: null` på kapitlet.

**Tjek:** worker- og api-tests, typecheck. Forslaget til et rigtigt afsnit prøves i
opgave 10.

**Stop: Marc committer.**

## Opgave 5: Kunden godkender eller springer over

**Filer:** `packages/shared/src/book-audio.ts`, `progress.ts`,
`apps/api/src/book-audio/book-audio.service.ts`, `book-audio.controller.ts`,
`apps/api/src/books/books.service.ts`, `packages/api-client/src/client.ts`, `hooks.tsx`,
`apps/app/src/pages/book/story.tsx`, `apps/app/src/pages/library/library.tsx`,
`apps/mobile/src/components/book/journey.tsx`, `packages/shared/src/i18n/app.*.json`,
`docs/BOOK_PIPELINE.md`, `docs/STORY_FLOW.md`, `docs/DOMAIN.md`
**Test:** `apps/api/src/book-audio/book-audio.test.ts`

- [x] Typerne i `book-audio.ts`:

```ts
/** Afsnit, der ikke kunne læses op, med et forslag. `support`: vi hjælper. */
export const BlockedAudioSchema = z.object({
  state: z.enum(['preparing', 'ask', 'support']),
  paragraphs: z.array(z.object({ id: z.string(), text: z.string(), suggestion: z.string().nullable() })),
});

export const ResolveBlockedSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('skip') }),
  z.object({
    action: z.literal('approve'),
    paragraphs: z.array(z.object({ id: z.string(), text: z.string().trim().min(1).max(MAX_SEGMENT_CHARS) })).min(1),
  }),
]);
export type ResolveBlocked = z.infer<typeof ResolveBlockedSchema>;
```

  Hvert kapitel i `BookAudioSchema` får
  `blocked: BlockedAudioSchema.nullable().default(null)`.
- [x] Skriv testene først:

```ts
it('spring over gør kapitlet klart uden at ændre teksten', async () => {
  await blockChapter(0, ['p1']);
  await service.resolveBlocked(OWNER_ID, bookId, chapterId, { action: 'skip' });
  expect(await audioRow(0)).toMatchObject({ status: 'ready', blockedParagraphIds: [] });
  expect((await chapterRow(0)).version).toBe(1);
  expect(jobs.size).toBe(1);
});

it('en godkendt tekst ændrer kun det afviste afsnit og læser kapitlet op igen', async () => {
  await blockChapter(0, ['p1']);
  await service.resolveBlocked(OWNER_ID, bookId, chapterId, {
    action: 'approve', paragraphs: [{ id: 'p1', text: 'Vi flyttede.' }],
  });
  expect((await chapterRow(0)).content[0]!.text).toBe('Vi flyttede.');
  expect(await audioRow(0)).toMatchObject({ status: 'queued', blockedParagraphIds: [] });
});

it('et afsnit, der ikke er afvist, kan ikke ændres i den låste bog', async () => {
  await blockChapter(0, ['p1']);
  await expect(service.resolveBlocked(OWNER_ID, bookId, chapterId, {
    action: 'approve', paragraphs: [{ id: 'p2', text: 'Noget andet' }],
  })).rejects.toBeInstanceOf(BadRequestException);
});
```

- [x] `resolveBlocked(userId, bookId, chapterId, input)`:
  1. `books.getAsCreator`, så en modtager ikke kan ændre bogen.
  2. I en transaktion hentes lydrækken `for update`. Er der ingen afviste afsnit:
     409.
  3. `skip`: `status: 'ready'`, `blockedParagraphIds: []`, `error: null`.
  4. `approve`: id'erne skal være præcis de afviste, ellers 400. Skift kun deres
     `text`, behold `factIds`, regn `wordCount` ud igen, og sæt `version` én op.
     Lydrækken bliver `queued` med `blockedParagraphIds: []`.
  5. Et åbent ønske med `audioBlocked` på kapitlet bliver `discarded` eller `kept`.
  6. Læg `JOB_NAMES.bookAudio` i kø begge gange. Jobbet gør bogen færdig, når
     intet mangler. Flyt `queue.add` fra `start` til en privat metode, som begge bruger.
- [x] Ruten er `POST books/:id/audio/:chapterId/blocked` med
  `ZodValidationPipe(ResolveBlockedSchema)`.
- [x] `get` udfylder `blocked`. `block_count >= 2` er `support`, et ønske med status
  `pending` er `preparing`, og resten er `ask`. Kun skaberen får afsnittene.
- [x] `bookProgress`: `audio` får `blocked?: number`. Trinnet `voicing` har
  `actor: 'user'`, når `blocked > 0`. Tæl rækkerne i `books.service.ts` ved siden af
  `ready`.
- [x] Klienten: `api.books.resolveBlocked` og `useResolveBlocked(id)`, som henter
  lyden, kapitlerne og bogen igen. `useBookAudio` spørger også igen hvert 5. sekund,
  mens et kapitel er `preparing`.
- [x] I `VoicingProgress` på web og mobil vises ét kort pr. kapitel med `blocked`:

| Nøgle | Dansk |
|---|---|
| `voicing.blocked.title` | `Ét afsnit i "{chapter}" kunne ikke læses op` |
| `voicing.blocked.preparing` | `Vi finder et forslag til dig.` |
| `voicing.blocked.ask` | `Sådan kan det siges i stedet. Du kan rette i det.` |
| `voicing.blocked.support` | `Vi kigger på det og skriver til dig. Du kan også rette det eller springe det over.` |
| `voicing.blocked.approve` | `Godkend og læs op` |
| `voicing.blocked.skip` | `Spring over i lyden` |
| `voicing.blocked.skipNote` | `Afsnittet bliver stående i bogen.` |

  Feltet er udfyldt med forslaget, ellers med den nuværende tekst. "Det tager længere
  end ventet" vises kun for fejlede kapitler uden `blocked`.
- [x] I `library.tsx` siger boksen "Ét afsnit venter på dig", når trinnet er
  `voicing`, og det er brugerens tur.
- [x] Ret de tre docs. I `DOMAIN.md` skal undtagelsen til "Tekst låses før lyd" stå.

**Tjek:** tests, typecheck og build. Se kortet på web i 375 px og computerbredde og i
simulatoren, med et kapitel sat som afvist på en testbog efter Marcs ja.

**Stop: Marc committer.**

## Opgave 6: "Prøv igen" i admin

**Filer:** `apps/api/src/book-audio/book-audio.service.ts`,
`apps/api/src/customers/customers.controller.ts`, `customers.service.ts`,
`customers.module.ts`, `packages/api-client/src/client.ts`, `hooks.tsx`,
`apps/admin/src/routes/customers.tsx`, `apps/admin/src/i18n/*.json`
**Test:** `apps/api/src/book-audio/book-audio.test.ts`

- [x] Test først: med ét færdigt, ét fejlet og ét afvist kapitel sætter `retry` kun det
  fejlede til `queued` og lægger ét job i kø.
- [x] `retry(bookId)`:

```ts
await this.db
  .update(chapterAudio)
  .set({ status: 'queued', error: null })
  .where(and(
    eq(chapterAudio.bookId, bookId),
    eq(chapterAudio.status, 'failed'),
    sql`${chapterAudio.blockedParagraphIds} = '[]'::jsonb`,
  ));
// Et job, der venter på næste forsøg, ville ellers optage bogens job-id.
const waiting = await this.queue.getJob(bookAudioJobId(bookId));
if (waiting && !(await waiting.isActive())) await waiting.remove();
await this.enqueueBook(bookId);
```

  `enqueueBook` er den private metode fra opgave 5. Bygges opgave 6 først, laves den her.
- [x] `POST admin/books/:id/audio/retry` kun for staff. Gem `audio_retried` med
  `targetType: 'book'` og bogens skaber som `customerId`.
- [x] Knappen **Prøv oplæsningen igen** står på bogen i admin, når status er
  `generating_audio`.

**Tjek:** tests og typecheck. Marc ser knappen med sit eget login.

**Stop: Marc committer.**

## Opgave 7: Mail om smagsprøven

**Filer:** `apps/worker/src/writing/writing.processor.ts`,
`apps/worker/src/mail/book-mail-content.ts`, `i18n/da.json`, `i18n/en.json`,
`docs/STORY_FLOW.md`
**Test:** `apps/worker/src/writing/sample-mail.test.ts` (ny)

- [x] Test først, med PGlite fra opgave 3 og `../ai/steps`, `../ai/review` og
  `../mail/book-mail` erstattet: en ubetalt bog med to kapitler i dispositionen køres
  to gange og giver præcis én mail, `sample`. En betalt bog får den aldrig.
- [x] Ved betalingsmuren i `write`:

```ts
if (index > 0 && !(await this.paid(bookId))) {
  // promptVersion er kun sat, når denne kørsel skrev kapitel 1.
  if (promptVersion) await sendBookMail(this.db, bookId, 'sample');
  this.logger.log(`Book ${bookId} waits for payment after chapter 1`);
  return;
}
```

- [x] Tilføj `sample` til `BookMail` og teksterne:

| Nøgle | Dansk |
|---|---|
| `sample.subject` | `Dit første kapitel er klar` |
| `sample.kicker` | `Din bog er begyndt` |
| `sample.title` | `Hør, hvordan den begynder` |
| `sample.lead` | `Hej {name}. Det første kapitel af din bog er klar. Du kan læse og høre begyndelsen nu.` |
| `sample.button` | `Hør begyndelsen` |
| `sample.note` | `Det koster ikke noget at læse og lytte til begyndelsen.` |
| `sample.text` | Samme indhold som ren tekst med `{url}` |

**Tjek:** tests. Send én testmail til Marc efter aftale, og åbn linket på en telefon.

**Stop: Marc committer.**

## Opgave 8: To gavebeviser

**Filer:** `packages/shared/src/gift.ts`, `gift-mail.ts`, `i18n/gift-mail.*.json`,
`i18n/app.*.json`, `apps/api/src/gifts/gifts.service.ts`,
`apps/app/src/pages/gifts/gift-buy.tsx`, `apps/app/src/components/gifts/gift-print.tsx`,
`apps/web/lib/content.ts`, `docs/DOMAIN.md`
**Test:** `packages/shared/src/gift-mail.test.ts`

- [x] I `gift.ts`. Sidetallet kommer fra bogtypen, så prisen kun står ét sted:

```ts
/** De to gavebeviser, som ekstra sider: en kort bog eller hele livet. */
export const GIFT_BOOKS = { short: 0, life: bookPages('life-story') - BASE_PAGES } as const;

/** Om gaven dækker "Hele mit liv" uden, at modtageren betaler selv. */
export function giftCoversLife(extraPages: number): boolean {
  return extraPages >= GIFT_BOOKS.life;
}
```

- [x] `GiftSchema` får `extraPages: z.number().int().default(0)`, og `toGift` sender
  feltet. `CreateGiftSchema` tager stadig imod 5 og 15 fra gamle bundles.
- [x] Trin 1 i `gift-buy.tsx` får to radiokort i samme stil som leveringen i trin 3.
  Prisen er `pagesPrice(base.amount, BASE_PAGES + GIFT_BOOKS[key])`. Fjern
  "Gør bogen længere" fra trin 4, og vis valget i oversigten. Et gammelt udkast
  bliver til `giftCoversLife(saved.extraPages ?? 0) ? GIFT_BOOKS.life : GIFT_BOOKS.short`.

| Nøgle | Dansk |
|---|---|
| `gifts.buy.book` | `Hvilken bog vil du give?` |
| `gifts.buy.book.short` | `En kort bog` |
| `gifts.buy.book.shortText` | `Det, de gerne vil give videre, eller en periode af deres liv. Ca. 10 sider.` |
| `gifts.buy.book.life` | `Hele livet` |
| `gifts.buy.book.lifeText` | `Fra barndom til i dag, kapitel for kapitel. Ca. 20 sider.` |

- [x] Test først i `gift-mail.test.ts`: mailen med `extraPages: 0` indeholder "Det, jeg
  vil give videre" og ikke "Hele mit liv". Med `10` indeholder den "Hele mit liv".
- [x] Mailen og det printede gavebevis får `giftHtml.coversShort` ("Gælder til Ét
  kapitel af livet eller Det, jeg vil give videre") eller `giftHtml.coversLife`
  ("Gælder til alle bøger, også Hele mit liv"). Linjen om ekstra sider vises kun, når
  de ikke går op i de to gaver. Print får de samme tekster i `app.*.json`.
- [x] Landingens `giftPage.includes.priceNote`:
  `En kort bog koster 249 kr. En bog om hele livet koster 298 kr. Begge er med lydbog.`
  Tallene regnes ud med `giftPrice.amount` og `extraPagesPrice(GIFT_BOOKS.life)`.
- [x] Fjern oversættelser, ingen bruger, og ret "Gavekort" i `DOMAIN.md`.

**Tjek:** `pnpm test`, typecheck og build. Gennemfør købet frem til Stripe. Marc
godkender, før der betales i Stripes testmiljø.

**Stop: Marc committer.**

## Opgave 9: Lydeksemplet

**Filer:** `apps/web/lib/example.ts`, `packages/shared/src/landing-example.ts`

- [x] Marc finder fortælleren og får et skriftligt ja til stemme, tekst og navn på
  landingen. Samtykket gemmes uden for repoet.
  Det skal stå udtrykkeligt, at stemmen her bruges til andet end egen bog, for
  appen lover det modsatte (`voice.point.own`). To ja: ét til at lave eksemplet
  og ét til det færdige klip.
- [x] Fortælleren laver et kapitel i Storvify. Vælg 60-90 sekunder med én konkret
  scene, uden andre genkendelige personer, medmindre de også har sagt ja.
- [x] Eksemplet ligger uden for repoet, som er offentligt: `example.json` og
  lydfilen i bucketen `landing` (`apps/web/lib/example.ts`). Så kan det fjernes
  helt, hvis samtykket trækkes tilbage.
- [x] Migrationen `0103_landing_bucket` er kørt 27. dec.
- [x] Afspilleren står også på forsiden, i feltet med videoen, med link til teksten.
- [x] Læg først lydfilen og så `example.json` op i bucketen `landing` i Supabase
  Studio. Formatet står i `packages/shared/src/landing-example.ts`: `audio`
  (filnavnet) og `chapter`, `title`, `narrator` og `paragraphs` på `da` og `en`.
  Siden og linkene viser sig selv efter ca. 10 minutter.
  **Lagt op 27. dec.** (54 sekunder). Marc har oplyst, at fortælleren har skrevet
  ja. Vises på den rigtige side, når koden er merget til `main`.

**Tjek:** afspil i Safari på iPhone og i
Chrome på dansk og engelsk side.

**Stop: Marc committer.**

## Opgave 10: Prøve før åbning

Hvert punkt, der koster penge, kræver Marcs ja først.

- [x] Tryk "Prøv igen" på den bog, der har hængt siden 21. december. Forvent, at de
  fem andre kapitler bliver færdige, og at der kommer ét forslag. Regn med
  højst ca. 50 kr. til ElevenLabs.
  **Resultat 26. dec.:** alle seks kapitler er læst op for 4,80 dollar. Intet
  afsnit blev afvist denne gang, så der kom intet forslag.
- [x] Prøv både "Godkend og læs op" og "Spring over i lyden".
  **Resultat 26. dec.:** begge virker. Afvisningen blev fremkaldt (ElevenLabs
  afviste intet selv), resten var ægte og kostede 1,82 dollar.
- [x] Længere pauser i oplæsningen, fundet ved at måle kapitel 1 og 5 i en færdig bog.
  0,9 sek. ekstra efter titlen og 0,4 mellem afsnit. Gælder
  nye oplæsninger; kapitler med lyd bliver, som de er.
- [x] Loftet for oplæsning spærrer ikke længere for "Prøv oplæsningen igen".
- [x] Udgår: bogen fra 25. november blev slettet 21. december.
- [x] Køb begge gaver i Stripes testmiljø, indløs dem, og se 249 og 298 kr. i kredit.
- [x] Flyttet til Storvify/storvify#166: én person på 60+ laver en bog uden hjælp.
  Vejledning: `2026-12-26-proeve-med-60-plus.md`.
- [x] `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
- [ ] Marc committer, pusher `develop` og merger pull request 155 til `main`.

Fjernelse af noindex og Cloudflare Access er selve åbningen og Marcs beslutning.

## Efter åbning

PDF af bogen får sin egen spec og plan. Derefter følger webafspilleren, der husker
stedet, og de skjulte påstande fra `docs/storvify-analyse.md`.
