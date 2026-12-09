# Fotobibliotek til AI-udkastene

Spec, 7. dec. 2026. Bygger på AI-udkastene (`apps/worker/src/social-drafts`),
grafikken (`apps/worker/src/social/video`), opslagene i admin
(`apps/admin/src/routes/social*`) og reglerne i `docs/MARKETING.md`.

## Mål

AI'ens grafik til opslag skal have rigtige fotos bag teksten i stedet for kun
en farvet baggrund. Fotoene kommer fra vores eget bibliotek på ca. 100
håndvalgte fotos, som gruppen uploader i admin. Claude vælger et foto til
hvert opslag og må style det og, når det er nødvendigt, redigere det lidt med
Flux.

**Ægthed er det vigtigste.** Fotoene skal se rigtige ud. Hellere originalen
end en redigering, der ligner AI. Intet "AI slop".

## Sådan er det i dag

- Claude skriver tre bud pr. tidspunkt, og koden og Jev vælger det bedste
  (`draft-check.ts`, `bestDraft`). Prompt v7 har feltet `photo`: et engelsk
  søgeord.
- Grafikken (`compositions.tsx`) kan lægge et foto bag teksten (`photo` på
  `SlideProps` og `ReelProps`) med en bordeaux gradient nederst.
- Fotoet hentes fra Pexels (`social/pexels.ts`), men Pexels udsteder ikke
  nye nøgler, så `PEXELS_API_KEY` er tom, og grafikken laves uden foto.
- Rester fra en forkastet tur ligger i `apps/worker/src/social/photos/`
  (Pexels og Unsplash), og `social/pexels.ts` mangler, så workeren
  typechecker ikke. Ryddes op i første opgave.

## Beslutninger

| Spørgsmål | Valg |
|---|---|
| Hvem lægger fotos ind? | Hele gruppen, løbende, i admin. |
| Hvor bor biblioteket? | En tabel i databasen og filer i `social-media`-bucket'en. En side i admin under Marketing. |
| Pexels og Unsplash? | Venter. Vi uploader selv. API-koden fjernes; den kan bygges igen, når der er en nøgle. |
| Hvem skriver beskrivelsen? | Claude foreslår ved upload, den der uploader retter. |
| Mennesker på fotos? | Tilladt. Flux redigerer aldrig et foto med mennesker. Teksten giver aldrig en person på et foto navn, alder eller citat og antyder aldrig, at personen er kunde. |
| Styling | Uden AI, i vores egen grafik: fade i én side, beskæring og fokus, zoom i reels, Storvifys farvetone. Fotoet selv røres ikke. |
| Redigering | Kun når Claude beder om det, og kun tre slags: fjerne en forstyrrende ting, udvide billedet til formatet, justere lys eller årstid. |
| Billedmodel | Flux fra Black Forest Labs (bfl.ai), betaling efter forbrug (1 credit = 1 cent). Ikke videreforhandlere som flux-context.org. |
| Kan en redigering fortrydes? | Ja. Er fotoet redigeret, renderes også en version med originalen, og admin kan skifte med ét klik. |
| Kvalitetsnet | Ægthedstjek: Claude sammenligner original og redigeret foto. Fejler det, bruges originalen. |

## Data

### Ny tabel `stock_photos`

| Kolonne | Type | Betydning |
|---|---|---|
| `id` | uuid | |
| `path` | text | Filen i `social-media`-bucket'en under `library/`. Offentlig, så Remotion og Meta kan hente den. |
| `description` | text | Hvad fotoet viser og stemningen, 1-2 sætninger. Tom, mens Claude beskriver. |
| `has_people` | boolean | Er der mennesker på fotoet. Flux rører aldrig et foto med `true`. |
| `source` | text | `pexels`, `unsplash`, `own` eller `other`. |
| `source_url` | text, nullable | Link til fotoets side hos kilden, når der er en. |
| `status` | text | `describing`, `ready` eller `archived`. Kun `ready` kan vælges. |
| `created_by` | uuid, nullable | Den af os, der uploadede. `set null`, når kontoen slettes. |
| `created_at`, `updated_at` | timestamp | |

RLS slået til uden policies, som de andre social-tabeller (kun api og worker).

### Nye kolonner på `posts`

- `photo_id` uuid, nullable, `references stock_photos(id) on delete set null`:
  fotoet, opslagets grafik bygger på. Bruges til "ikke brugt de sidste 4
  uger" og til at vise fotoet i admin.
- `unedited_media_url` text, nullable: grafikken med originalfotoet, når
  fotoet er redigeret. Tom ellers.

Udvides i én migration (kun nye kolonner og en ny tabel, intet fjernes).
Migrationen køres ikke uden udviklerens ja.

## Flow

### Upload i admin

1. Ny side **Marketing → Fotos** (`/social/photos`): et gitter med fotoene,
   en upload-knap (flere filer ad gangen) og et filter for arkiverede.
2. Upload bruger samme signerede upload som opslag (`social.upload`), med
   stien under `library/`. Derefter kalder admin `POST /admin/social/photos`
   med stien, kilden og evt. link.
3. Api'en opretter rækken med `status = 'describing'` og lægger jobbet
   `DESCRIBE_PHOTO` i `social`-køen. Api'en laver ingen AI-kald.
4. Workeren sender fotoet til Claude Haiku (vision) og får en kort
   beskrivelse og `has_people`. Rækken får `status = 'ready'`. Prisen gemmes i
   `ai_usage` uden bog.
5. I admin kan beskrivelse, mennesker og kilde rettes, og et foto kan
   arkiveres. Et foto i brug af et opslag slettes ikke, kun arkiveres.

### Ugens udkast (torsdag og "Lav udkast nu")

1. Workeren henter fotos med `status = 'ready'`, undtagen dem, et opslag med
   `scheduled_at` inden for de sidste 4 uger bruger. Listen kommer med i
   prompten som `- id <uuid> (mennesker: ja/nej): <beskrivelse>`.
2. Prompt v8. Feltet `photo` (søgeord) afløses af:
   - `photoId`: et id fra listen eller tom streng.
   - `photoFocus`: `left`, `center` eller `right`, hvilken del af fotoet der
     skal ses, når det beskæres.
   - `photoEdit`: en kort instruks på engelsk eller tom streng. Kun de tre
     tilladte slags, og altid tom for et foto med mennesker.
3. `bestDraft` vælger buddet som i dag.
4. Et `photoId`, der ikke er på listen, ignoreres (grafik uden foto).
5. Har buddet en `photoEdit`, og fotoet har `has_people = false`, redigeres
   det med Flux (se nedenfor). Ellers bruges originalen.
6. Grafikken renderes med fotoet, fokus og fade. Er fotoet redigeret,
   renderes samme grafik også med originalen, og den gemmes i
   `unedited_media_url`. Begge sprogudgaver bruger samme foto.
7. Beskeden i Google Chat nævner, hvor mange redigeringer der blev afvist af
   ægthedstjekket.

### Redigering med Flux

- Workeren sender originalfotoet og instruksen til Black Forest Labs' API
  (`BFL_API_KEY`) og venter på resultatet (deres API er asynkront: opret,
  så hent resultatet).
- Instruksen sendes med en fast ramme: ændr kun det beskrevne, bevar
  komposition, motiv, farver og stil, ingen nye mennesker, ingen tekst.
- Det redigerede foto lægges i bucket'en under `library-edits/`.
- **Ægthedstjek:** Claude Haiku (vision) får originalen, det redigerede foto
  og instruksen og svarer på to spørgsmål: Er kun det beskrevne ændret? Ser
  fotoet stadig ægte ud uden tegn på AI (forvrængede ting, plastikagtige
  flader, mærkelig tekst)? Er svaret nej på et af dem, bruges originalen.
- Fejler Flux eller tjekket teknisk, bruges originalen. Et opslag går aldrig
  tabt på grund af en redigering.

### Styling i grafikken

- `SlideProps` og `ReelProps` får `photoFocus` (`left`, `center`, `right`),
  som styrer `objectPosition`.
- Gradienten bliver en fade fra den side, teksten står i, så fotoet ses i
  den anden side. Storvifys bordeaux, som i dag.
- Reels beholder den langsomme zoom.
- Carousel: fotoet kun på første slide, som i dag.

### "Brug originalfoto" i admin

- Opslag med `unedited_media_url` viser i editoren en knap **Brug
  originalfoto** (og **Brug redigeret foto** bagefter).
- Api'en bytter `media_url` (og første `carousel_urls`) med
  `unedited_media_url`. Kun for opslag, der ikke er udgivet.

## Regler i brand-hjernen og Jev

- Brand-hjernen: "En person på et foto er aldrig en kunde. Giv aldrig en
  person på et foto et navn, en alder eller et citat, og skriv aldrig noget,
  der antyder, at personen har brugt Storvify."
- Jev får et femte spørgsmål i `jevCheck`: antyder opslaget, at en person er
  kunde, eller giver det en person navn, alder eller citat, uden at det er en
  bog med samtykke? Sorterer buddet fra.

## Oprydning

- `apps/worker/src/social/photos/` (rester) og Pexels-koden slettes.
  `PEXELS_API_KEY` fjernes fra rodens `.env.schema` og workerens pick-liste.
- `photo`-feltet (søgeord) i `DraftsSchema` afløses af de tre nye felter.
- Docs: `docs/MARKETING.md` (fotos, mennesker, redigering),
  `docs/RETENTION.md` (`stock_photos`, Black Forest Labs som tredjepart:
  får kun fotoet og instruksen), `docs/BOOK_PIPELINE.md` (Haiku vision,
  Flux og ægthedstjek), `docs/DEPLOYMENT.md` (`BFL_API_KEY`).

## Nøgler og priser

- `BFL_API_KEY` i Infisical under Development og Production, kun i
  workerens pick-liste. Påkrævet, fordi koden bruger den.
- Flux: ca. 3-7 cent pr. redigering. Med ca. 2-5 redigeringer om ugen under
  15 dollar om året.
- Claude Haiku: under 1 øre pr. beskrivelse og pr. ægthedstjek.

## Tests

Én test pr. regel (PROJECT.md):

- api: et nyt foto oprettes med `describing` og lægges i køen til
  beskrivelse.
- api: et foto i brug kan ikke slettes, kun arkiveres.
- api: "Brug originalfoto" bytter medierne og afvises for et udgivet opslag.
- worker-logik (ren funktion): et foto med mennesker redigeres aldrig; et
  ukendt `photoId` giver intet foto; fejler ægthedstjekket, bruges
  originalen.

Workeren har ikke et testscript i dag. De rene funktioner placeres, så de kan
testes (fx i `packages/shared` eller med et testscript i workeren); det
afgøres i planen.

## Uden for denne spec

- Pexels, Unsplash eller betalte billedbanker som kilde (senere, når der er
  en nøgle eller et budget).
- Søgning på Unsplash fra admin.
- AI-genererede fotos fra bunden.
- Video fra biblioteket (kun fotos).
