# Lav et opslag med AI i editoren

Spec, 7. dec. 2026. Bygger på AI-udkastene (`apps/worker/src/social-drafts`),
fotobiblioteket (`docs/superpowers/specs/2026-12-07-fotobibliotek-design.md`),
editoren (`apps/admin/src/components/post-editor.tsx`) og reglerne i
`docs/MARKETING.md`.

## Mål

Får vi en idé en dag, skal vi kunne bede AI'en om et opslag med det samme i
stedet for at vente på torsdagens udkast. **Opslaget er i centrum**: først
laves indholdet, så vælger vi dato og tid, hvor det passer bedst.

## Sådan er det i dag

- AI'en laver kun opslag i ét hug for næste uge: torsdag kl. 9 og ved "Lav
  udkast nu" (`GENERATE_WEEKLY_DRAFTS`). Jobbet springer over, hvis ugen er
  fuld, og indsætter selv opslagene på faste tidspunkter.
- "Nyt opslag" åbner editoren tom. Vi skriver selv tekst og uploader selv
  billede eller video.
- Idébanken samler idéer, som torsdagens udkast kan bruge. En idé markeres
  `used`, når et udkast bruger den. Editoren kan ikke sætte `ideaId`
  (`SavePostGroupSchema` har kun `bookId` og `campaignId`).

## Beslutninger

| Spørgsmål | Valg |
|---|---|
| Hvor startes det? | I "Nyt opslag". **Lav med AI** er første valg, **Upload selv** (billede/video) er andet. Og en knap **Lav opslag** på hver idé i Idébanken, der åbner editoren med idéen udfyldt. |
| Hvad skriver vi? | En idé i fritekst, eller en idé fra Idébanken. Valgfrit format (billede, reel, carousel) eller "AI vælger". |
| Indsætter AI'en opslaget? | Nej. Resultatet fylder editoren (tekst da/en og grafik), og vi retter og gemmer som altid. Opslaget findes først, når vi gemmer. |
| Hvor ligger resultatet, før vi gemmer? | Som returværdi på BullMQ-jobbet. Ingen ny tabel. |
| Dato og tid | Vi vælger selv. Editoren foreslår næste ledige tidsrum (morgen eller aften i `POST_SLOTS`) fra den valgte dag, i dag som standard. En simpel regel, ikke AI. |
| Samme kvalitet som torsdag? | Ja. Samme brand-hjerne, tre bud, kodens regler og Jev, fotobibliotek, evt. Flux og ægthedstjek, samme grafik. |
| Audio (oplæsning)? | Ikke i første omgang. Kun billede, reel og carousel. |
| Godkendelse | Uændret. Et gemt opslag er et udkast, til det er godkendt. |

## Flow

### I editoren

1. "Nyt opslag" viser to valg øverst: **Lav med AI** (valgt) og **Upload
   selv**. Upload selv er editoren, som den er i dag.
2. Lav med AI viser et tekstfelt "Hvad skal opslaget handle om?", et valg af
   format (AI vælger, billede, reel, carousel) og knappen **Lav indhold**.
3. Admin kalder `POST /admin/social/ai-drafts` med idéen, evt. `ideaId` og
   formatet. Api'en lægger jobbet `GENERATE_SINGLE_DRAFT` i
   `social-drafts`-køen og svarer med job-id'et. Api'en laver ingen AI-kald.
4. Editoren viser "Laver opslag, det tager 1-2 minutter" og spørger
   `GET /admin/social/ai-drafts/:jobId` hvert 3. sekund.
5. Når jobbet er færdigt, fylder editoren de danske og engelske tekster,
   slides og grafik (`mediaUrl`, `carouselUrls`, `photoId`,
   `uneditedMediaUrl`) ud. Vi kan rette alt, som i et almindeligt opslag, og
   også trykke **Lav indhold** igen for et nyt forslag.
6. Dato og tid står på forslaget "Hvor passer den bedst ind" (se nedenfor).
   Vi gemmer som i dag. Opslaget får `ideaId`, hvis det kom fra en idé, og
   idéen markeres `used`.

Lukker vi editoren under eller efter jobbet, uden at gemme, sker der ikke
mere. Grafikken bliver liggende i bucket'en (se "Opbevaring").

### Fra Idébanken

- Hver idé, der ikke er brugt eller arkiveret, får knappen **Lav opslag**.
  Den åbner "Nyt opslag" med Lav med AI valgt og idéens tekst og id udfyldt.
  Jobbet startes først, når vi trykker **Lav indhold**.

### "Hvor passer den bedst ind"

- Editoren har en dato (i dag som standard). Forslaget er det første tidsrum
  i `POST_SLOTS` den dag eller senere, som ikke er passeret og ikke har et
  opslag i forvejen (en gruppe da/en tæller som ét). Tiden sættes til
  tidsrummets start.
- Ren funktion i `packages/shared` (`suggestSlot(day, now, taken)`), så den
  kan testes. Listen over optagne tidsrum kommer fra de opslag, admin
  allerede har hentet til ugen; findes ingen, foreslås næste tidsrum.
- Vi kan altid vælge en anden dato og tid.

### Workeren

Ugens pipeline deles, så ét bud kan laves uden at indsætte noget:

- Det, der i dag sker pr. tidspunkt (`bestDraft` → `pickPhoto` /
  `resolvePhoto` → `renderSafely` og den uredigerede grafik), flyttes til en
  funktion, der returnerer udgaverne i stedet for at indsætte dem. Ugens job
  kalder den og indsætter som i dag; ingen ændring i, hvad ugens job gør.
- `GENERATE_SINGLE_DRAFT` henter samme kontekst som ugens job (bøger med
  samtykke, kampagner der kører den valgte dag, fotos, seneste opslag, bedste
  opslag) og kalder Claude med en ny prompt `socialDraftDaV1`: ét emne, tre
  bud, samme brand-hjerne og felter som `socialDraftsDaV8`, men uden dag og
  tidsrum. Formatet låses, hvis vi valgte et.
- Består intet bud tjekket, fejler jobbet med grundene (fx "lød som
  reklame"), og editoren viser dem.
- Returværdien er de to udgaver (da og en) med tekst, slides, medie-URL'er,
  `photoId`, `uneditedMediaUrl`, `bookId` og `campaignId`, samt antal
  afviste eller fejlede fotoredigeringer.
- Google Chat får ingen besked; vi sidder selv og venter på resultatet.

### Api

- `POST /admin/social/ai-drafts` med `{ idea, ideaId?, format? }`, samme
  rolle som de andre social-ruter. Lægger jobbet i kø med 1 forsøg (et nyt
  forsøg koster igen; vi kan selv trykke igen).
- `GET /admin/social/ai-drafts/:jobId` svarer `{ state: 'running' }`,
  `{ state: 'done', draft }` eller `{ state: 'failed', reason }`. Ukendt id
  giver 404.
- Jobbet beholdes i køen i 1 time efter det er færdigt
  (`removeOnComplete: { age: 3600 }`), så editoren kan nå at hente det.
- `SavePostGroupSchema` (det, editoren gemmer med) får `ideaId` (uuid, valgfri), og `PostVariantSchema` får `photoId` og `uneditedMediaUrl` til en ny udgave. Gemmer vi med `ideaId`,
  markeres idéen `used` i samme kald. Skemaet udvides kun; gamle klienter
  sender bare intet `ideaId`.

## Fejl

- Fejler jobbet (Claude, Jev eller render), viser editoren grunden og
  knappen **Prøv igen**. Det, vi har skrevet, røres ikke.
- Fotoredigering og render har samme net som ugens job: originalen eller
  grafik uden foto. Et forslag går aldrig tabt på grund af et foto.
- Er jobbet væk (fx efter en genstart af Redis), svarer api'en 404, og
  editoren siger, at forslaget er udløbet.

## Pris og tid

- Ca. 1-2 minutter pr. forslag.
- Pris som ét tidspunkt i ugens udkast: Claude-kaldet (mindre, ét emne),
  op til tre Jev-tjek, evt. én Flux-redigering og ét ægthedstjek. Under 1
  krone pr. forslag. Gemmes i `ai_usage` uden bog, som ugens udkast.

## Opbevaring

- Grafik fra et forslag, vi ikke gemmer, bliver liggende i
  `social-media`-bucket'en uden et opslag. Det beskrives i
  `docs/RETENTION.md`. Ingen persondata: kun vores egen tekst og fotos fra
  biblioteket. Oprydning af forældreløse filer er uden for denne spec.
- Jobbets returværdi ligger i Redis i højst 1 time.

## Tests

Én test pr. regel (PROJECT.md):

- shared: `suggestSlot` springer passerede og optagne tidsrum over og går
  videre til næste dag.
- api: et AI-forslag lægges i køen, og status svarer `done` med udkastet
  eller `failed` med grunden.
- api: gemmes et opslag med `ideaId`, markeres idéen `used`.

Ugens job testes ikke på ny; delingen verificeres med typecheck, build og at
dets adfærd er uændret.

## Docs

- `docs/MARKETING.md`: Lav med AI i editoren og Lav opslag i Idébanken.
- `docs/BOOK_PIPELINE.md`: prompten `socialDraftDaV1` og jobbet.
- `docs/RETENTION.md`: grafik fra forslag, der ikke gemmes.

## Uden for denne spec

- Audio-opslag (oplæsning) fra editoren.
- AI, der vælger tidspunktet ud fra resultater.
- Oprydning af forældreløs grafik i bucket'en.
- At rette et eksisterende opslag med AI ("skriv om").
