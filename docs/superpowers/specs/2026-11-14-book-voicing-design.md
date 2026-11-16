# Oplæsning af hele bogen

Spec, 14. nov. 2026. Bygger på "Oplæsning" i `docs/BOOK_PIPELINE.md`,
"Stemmen" i `docs/DOMAIN.md`, trinnet `sample` i `docs/STORY_FLOW.md` og
udklippet af stemmeprøven (`2026-11-14-voice-sample-extraction-design.md`).

**Forudsætning:** stemmeprøve-arbejdet og flytningen af stemmevalget til
købsboksen ligger ucommittet i working tree. Det committes først, så de to
ændringer ikke blandes.

## Mål

Når bogen er købt, læses hele bogen op med den stemme, brugeren valgte i
købsboksen: deres egen (en klon af stemmeprøven) eller Ida eller Mads. Mens
det sker, viser en venteside, at bogen bliver lavet, kapitel for kapitel, og
teksten kan læses imens. Afspilleren, hvor bogen høres med fremhævede ord,
kommer senere; ordenes tider gemmes nu, så den kan bygges oven på.

## Beslutninger

| Spørgsmål | Valg |
| --- | --- |
| Hvilke bøger | Alle købte bøger. `read_aloud = voice`: egen stemme. `read_aloud = text`: den Storvify-stemme, brugeren valgte (Ida eller Mads) |
| Hvornår | Først når bogen er købt og stemmen valgt. Ingen kloning af hele bogen før købet. Teaseren (ca. 45 sek. før købet) er uændret |
| Hvad brugeren ser | Et nyt trin `voicing` ("Bogen læses op", vores tur) mellem købet og "Klar". Ventesiden viser kapitlerne, efterhånden som de bliver færdige, og "Læs bogen imens" |
| Klar | Først når alle kapitler har lyd |
| Lydens form | Én mp3 pr. kapitel. Kapitlets titel og afsnit læses op afsnit for afsnit og samles med ffmpeg |
| Klonen | Én klon for hele bogen, i ét job, slettes i `finally` |
| Pris | Logges i `ai_usage` som `book_audio`. Lyden har sit eget loft, der følger bogens længde: den forventede pris for bogens tegn plus 20 %. Loftet på $15 pr. bog gælder kun teksten og tæller ikke lyden med |
| Drift | Loft over lydkøen og et oprydningsjob for efterladte kloner bygges nu |
| Bøger købt før | Får ingen lydbog og forbliver "Klar" |

## Hvilken Storvify-stemme

`POST /books/:id/voice/text` gemmer i dag kun `read_aloud = text`, ikke om det
var Ida eller Mads. Den får en body `{ voice: 'ida' | 'mads' }`, som gemmes i
en ny kolonne `books.stock_voice` (text, null, check `ida`/`mads`). Uden body
(ældre apps) gemmes `ida`. Migrationen tilføjer kun kolonnen (udvid; der er
intet at trække sammen). Købsboksen sender den valgte stemme med.

Stemmen til oplæsningen er altså `own`, når `read_aloud = voice`, og ellers
`stock_voice ?? 'ida'`.

## Data: `chapter_audio`

Ny tabel. Én række pr. kapitel. Hænger på kapitlet med `on delete cascade`
og har `book_id` til opslag. RLS slået til uden policies, som `audio_tracks`.

| Kolonne | Type | Betyder |
| --- | --- | --- |
| `id` | uuid | |
| `chapter_id` | uuid → `book_chapters.id`, cascade, unik | |
| `book_id` | uuid → `books.id`, cascade | |
| `voice` | `own` \| `ida` \| `mads` | Stemmen, kapitlet er læst op med |
| `status` | `queued` \| `ready` \| `failed` | Som `audio_tracks` |
| `storage_path` | text, null | `{bookId}/chapters/{chapterId}.mp3` i bucket'en `book-audio` |
| `duration_ms` | integer | |
| `words` | jsonb `ChapterWord[]` | Ord med tider: `{ paragraphId, from, to, start, end }`. `from`/`to` er tegn i afsnittets tekst; titlen har `paragraphId` `title` |
| `error` | text, null | |
| `created_at`, `updated_at` | | |

Rækkerne oprettes som `queued` for alle kapitler, når oplæsningen starter.
En bog uden rækker er købt før denne ændring og har ingen lydbog.

## Start: `BookAudioService.start(bookId)` (`apps/api`)

Kaldes, når en bog både er betalt og har en stemme valgt:

1. Stripe-webhooken (`SampleService.webhook`), når bogen bliver betalt, og
   `read_aloud` allerede er sat (almindeligt køb).
2. `VoiceService.chooseOwn` og `chooseText`, når bogen allerede er betalt
   (gavebog).

Den gør i én transaktion: opretter `queued`-rækker for alle kapitler (gør
intet, hvis der allerede er rækker) og sætter `books.status` til
`generating_audio`. Bagefter lægger den jobbet `book` på køen `audio` med
`{ bookId }` og id'et `book-audio-{bookId}` (`attempts: 5`, eksponentiel
backoff, fjernes ved succes og ved endelig fejl). `readyIfPaid` i
`VoiceService` udgår: bogen bliver først `ready`, når lyden er lavet.

## Worker: jobbet `book` på køen `audio`

`AudioProcessor` skelner på `job.name`: `teaser` som i dag, `book` som her.

1. Hent bogen, stemmen og kapitlerne med `queued`- eller `failed`-rækker.
   Er alle `ready`, sæt bogen `ready` og stop.
2. Egen stemme: lav klonen fra stemmeprøven én gang (`withClone`, som
   teaseren). Ellers Storvifys stemme-id.
3. For hvert manglende kapitel, i rækkefølge:
   - Del kapitlet i segmenter (`audioSegments`): titlen og hvert afsnit. Et
     afsnit over 9.000 tegn deles ved sidste sætning før grænsen.
   - Læs hvert segment op med `text-to-speech/{voice}/with-timestamps`
     (`eleven_multilingual_v2`) med `previous_text` og `next_text`, så
     tonefaldet hænger sammen. Gem hvert segment som fil i en midlertidig
     mappe og mål dets længde med ffprobe.
   - Saml segmenterne med ffmpeg (`concat`) til én mp3, og regn ordenes tider
     om med segmenternes længder (`joinTimings`).
   - Upload til `book-audio`, sæt rækken `ready` med sti, længde og ord, og
     log prisen i `ai_usage` (`book_audio`).
   - Den midlertidige mappe slettes i `finally`.
4. Slet klonen i `finally` (som teaseren).
5. Når alle kapitler er `ready`, sæt `books.status = 'ready'`.

**Loftet for lyden:** før hvert segment tjekker jobbet, at det, bogen har
brugt på `book_audio` i `ai_usage`, er under `audioBudget(chars)` =
`chars / 1000 × PRICE_PER_1000_CHARS × 1,2`, hvor `chars` er alle bogens
segmenters tegn. Over loftet stopper jobbet uden nye forsøg
(`UnrecoverableError`), kapitlet bliver `failed`, og support får en mail. Det
fanger et job, der gentager sig; en almindelig oplæsning bruger ca. 1,0 gange
den forventede pris. `spentOn` i `apps/worker/src/ai/budget.ts` regner ikke
`book_audio` med, så loftet på $15 fortsat kun gælder teksten.

Fejler et kapitel, prøver BullMQ igen, og jobbet fortsætter fra første
kapitel uden lyd. Ved endelig fejl sættes kapitlets række `failed` med fejlen,
og der sendes en mail til `SUPPORT_EMAIL` med bogens id (som loftet pr. bog
gør). Det at starte igen manuelt er ikke en del af denne ændring.

**Loft over køen:** workeren kalder `queue.setGlobalConcurrency(AUDIO_CONCURRENCY)`
på køen `audio` ved opstart. `AUDIO_CONCURRENCY = 3` som udgangspunkt; det
rigtige tal afhænger af ElevenLabs-planens stemmepladser (ikke tjekket). Teasere
og hele bøger deler køen.

**Oprydning af kloner:** et nyt job i `RetentionProcessor` hver time henter
stemmerne på kontoen (`GET /v1/voices`), og sletter klonede stemmer, hvis navn
starter med `storvify-`, som er ældre end en time, og hvis bog ikke har et
aktivt job på køen `audio`. Klonen hedder allerede `storvify-{bookId}`.

## Fremdrift

Nyt trin `voicing` i `BookStageSchema` og `STAGES` (vægt 5, `storvify`),
mellem `sample` og `ready`. `sample` går fra vægt 10 til 5, så totalen stadig
er 100, og alle andre procenter er uændrede. Ældre apps får `unknown` og beder om en
opdatering (`SentBookStageSchema`).

`bookProgress` får `audio?: { done: number; total: number } | null` (rækker i
`chapter_audio`, `ready` ud af alle). Betalt og stemme valgt:

- ingen rækker (købt før): `ready`
- `done < total`: `voicing`, målt som `done / total`
- ellers `ready`

## API

`GET /books/:id/audio` (kun betalte bøger, adgang via `BooksService.get`),
til ventesiden:

```ts
{
  voice: 'own' | 'ida' | 'mads';
  chapters: {
    chapterId: string;
    index: number;
    title: string;
    status: 'queued' | 'ready' | 'failed';
  }[];
}
```

Lyd-URL'er og ord kommer med afspilleren senere.

## App

- **Ventesiden `/books/:id/voicing`** (trinnet `voicing`, `stages.ts`):
  "Vi læser din bog op med din stemme" (eller "… med Idas stemme" / "Mads'
  stemme"), kapitlerne som en liste, hvor hvert kapitel får et flueben, når
  det er færdigt, og "Læs bogen imens", der åbner teksten
  (`/books/:id/review`). Siden spørger igen hvert 5. sekund. Har et kapitel
  `failed`: "Det tager længere end ventet. Vi er på sagen." Teksterne i
  `da.json`/`en.json`.
- "Bogen er klar" er uændret i denne omgang.

## Data og levetid

| Data | Hvor | Lever til | Slettes af |
| --- | --- | --- | --- |
| Kapitlernes lyd | `chapter_audio`, bucket `book-audio` | Så længe bogen findes | Purge af slettede bøger: filerne slettes sammen med teaserens, rækkerne følger med cascade |
| Klonen | ElevenLabs | Kun under jobbet | `finally` i jobbet, oprydningsjobbet efter en time |
| Til ElevenLabs | Bogens tekst (afsnit for afsnit) og stemmeprøven (kun egen stemme) | | |

`RetentionProcessor.purgeDeletedBooks` udvides med stierne fra
`chapter_audio`.

## Docs, der rettes i samme ændring

- `docs/DOMAIN.md`: livscyklussen (`voicing` mellem betaling og klar), og at
  hele bogen klones først efter købet.
- `docs/STORY_FLOW.md`: trinnet `voicing`, ventesiden og tabellen over trin
  og vægte.
- `docs/BOOK_PIPELINE.md`, "Oplæsning": jobbet `book`, loftet over køen,
  oprydningen og lydens eget loft er bygget; loftet på $15 gælder teksten.
- `docs/RETENTION.md`: rækken for kapitlernes lyd og klonen.

## Tests

Én test pr. regel (`PROJECT.md`):

- `audioSegments`: titlen og hvert afsnit bliver et segment, og et afsnit over
  9.000 tegn deles ved en sætningsgrænse.
- `joinTimings`: ordenes tider forskydes med de foregående segmenters længde
  og beholder afsnittets id.
- `bookProgress`: betalt med stemme og `done < total` giver `voicing`; uden
  rækker giver `ready`.
- `audioBudget`: loftet er bogens forventede pris plus 20 %.

Hjælpefunktionerne er rene funktioner i `packages/shared`. Jobbet,
endpointet og UI dækkes af typecheck og build og af en kørsel lokalt.

## Ikke med

- Afspilleren (`/books/:id/listen`), fremhævning af ord og "Lyt til bogen".
  Ordenes tider gemmes i `chapter_audio.words` til den.
- Genindspilning af et kapitel (de 3 gratis).
- Testsætningen, hvor brugeren hører og godkender klonen.
- At skifte stemme efter købet.
- At starte en fejlet oplæsning igen fra admin.
- Download af lydbogen.
