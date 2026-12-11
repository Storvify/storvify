# Bibliotek med logoer og grafiske elementer

Spec, 7. dec. 2026. Bygger på fotobiblioteket
(`docs/superpowers/specs/2026-12-07-fotobibliotek-design.md`), grafikken
(`apps/worker/src/social/video/compositions.tsx`), AI-udkastene
(`apps/worker/src/social-drafts`) og reglerne i `docs/MARKETING.md`.

## Mål

AI'ens grafik skal bruge vores rigtige logo og vores egne grafiske elementer
i stedet for kun "Storvify" som tekst og en koralfarvet streg. AI'en må
**eksperimentere**, men grafikken skal have en **rød tråd**: koden bestemmer
pladser, størrelser og at logoet altid kan ses, og AI'en vælger kun, hvad der
står på pladserne.

## Sådan er det i dag

- Logoet er teksten "Storvify" i Nunito (`Logo` i `compositions.tsx`). Øverst
  på et billede står en koralfarvet streg.
- Fotobiblioteket (`stock_photos`, Marketing → Fotos på `/marketing/photos`)
  har kun fotos. Claude vælger et foto pr. opslag (`photoId`).
- Overskriften brydes, hvor Claude sætter et linjeskift, og ellers i lige
  lange linjer (`socialDraftsDaV10`, `text-wrap: balance`).

## Beslutninger

| Spørgsmål | Valg |
|---|---|
| Hvad skal biblioteket rumme? | Fotos (som i dag), logoer og grafiske elementer. "Materialer" er elementer. |
| Hvor meget bestemmer AI'en? | Faste pladser. Koden har pladser og størrelser; AI'en vælger logovariant og evt. et element til hver plads. |
| Logo | Altid et logo. AI'en vælger variant; passer den ikke til baggrunden, vælger koden en, der gør. |
| Hvem beskriver filerne? | Den, der uploader. Ingen AI-beskrivelse (få filer, ingen pris). |
| Data | En ny tabel `brand_assets` ved siden af `stock_photos`. Fotoenes felter (mennesker, Flux, premium) giver ikke mening for et logo. |
| Admin | "Fotos" bliver til **Bibliotek** med fanerne Fotos, Logoer og Elementer. |

## Data

### Ny tabel `brand_assets`

| Kolonne | Type | Betydning |
|---|---|---|
| `id` | uuid | |
| `kind` | text | `logo` eller `element`. |
| `path` | text | Filen i `social-media`-bucket'en under `brand/` (PNG eller SVG med gennemsigtig baggrund). Offentlig, så Remotion kan hente den. |
| `description` | text | Kort navn eller beskrivelse, skrevet af den, der uploader. Claude vælger ud fra den. |
| `background` | text | Baggrunden, filen kan ses på: `light`, `dark` eller `any`. |
| `placement` | text, nullable | Kun elementer: `accent` (lille, øverst) eller `backdrop` (stort og svagt bag teksten). `null` for logoer. |
| `status` | text | `ready` eller `archived`. Kun `ready` kan vælges. |
| `created_by` | uuid, nullable | Den af os, der uploadede. `set null`, når kontoen slettes. |
| `created_at`, `updated_at` | timestamp | |

- Statusser og typer som zod-enums i `packages/shared` med check-constraints
  (`packages/db/CLAUDE.md`).
- En check sikrer, at `placement` er sat for `element` og `null` for `logo`.
- RLS slået til uden policies, som de andre social-tabeller (kun api og
  worker).
- Én migration, der kun udvider (en ny tabel). Den køres ikke uden
  udviklerens ja.

## Admin

- Sidebaren: **Fotos** bliver til **Bibliotek** (`nav.library`). Ruten
  `/marketing/photos` bliver til `/marketing/library`, og den gamle sti
  sender videre, så bogmærker virker.
- Siden har tre faner: **Fotos** (siden, som den er i dag), **Logoer** og
  **Elementer**.
- Logoer og Elementer: et gitter med filerne på en ternet baggrund (så
  gennemsigtighed ses), upload af en eller flere filer (PNG eller SVG), og
  pr. fil: beskrivelse, baggrund (lys, mørk, begge), placering (kun
  elementer) og arkivér/gendan. Et filter viser arkiverede.
- En fil kan først vælges af AI'en, når den har en beskrivelse. Upload
  kræver derfor beskrivelsen i samme formular.

## Api

Samme rolle og mønster som fotoruterne (`photos.service.ts`):

- `GET /admin/social/brand-assets` (alle filer; admin filtrerer på slags og arkiveret)
- `POST /admin/social/brand-assets/uploads` med `{ mimeType }`: kun
  `image/png` eller `image/svg+xml` (ellers 400). Svarer med en signeret
  upload til `brand/<uuid>.png|svg`, som ved fotos.
- `POST /admin/social/brand-assets` med `path`, `kind`, `description`,
  `background` og `placement` gemmer filen i tabellen.
- `PATCH /admin/social/brand-assets/:id` (beskrivelse, baggrund, placering,
  status).
- SVG renses ikke for scripts, men vises kun som `<img>` i admin og i
  grafikken, hvor scripts ikke kører. Bucket'en tillader `image/svg+xml` fra
  migrationen `0091_brand_assets_svg`. En SVG åbnet direkte fra bucket'en kan
  køre scripts på Supabase-domænet; det accepteres, fordi kun vi uploader, og
  domænet ikke har app-cookies.

## Grafikken

Pladserne er faste. Baggrunden er mørk ved bordeaux eller foto og lys ved
creme (hver anden slide i en carousel).

- **Logo** nederst, hvor teksten "Storvify" står i dag, med fast højde.
  Varianten er AI'ens valg, hvis den passer til baggrunden (`any` passer
  altid), ellers den første variant, der passer. Findes ingen, bruges
  teksten "Storvify" som i dag. I en carousel vælges varianten pr. slide,
  så logoet altid kan ses.
- **Accent** øverst, hvor den koralfarvede streg står i dag, med fast
  maks-størrelse. Uden accent står stregen som før. Accenten bruges kun på
  en baggrund, den passer til; ellers står stregen.
- **Backdrop** i siden modsat teksten, med fast størrelse og
  gennemsigtighed, kun når der ikke er foto, og kun på en baggrund, den
  passer til.
- Reel og lyd: logoet og accenten står, hvor logoet og den koralfarvede
  streg står i dag (i slutningen af en reel, i bunden af lyd). Ingen
  backdrop i reel og lyd i første omgang.
- Reglen for, hvilken fil der bruges på en baggrund, er en ren funktion
  (`brandFor(assets, choice, background)`), så den kan testes.

## AI'en

- Ny version af begge prompter: `socialDraftsDaV11` og `socialDraftDaV4`.
  Systemteksten forklarer pladserne. Brugerteksten får to lister:
  `Logoer` og `Elementer`, med id, beskrivelse, baggrund og placering.
- Hvert bud får tre nye felter, fælles for dansk og engelsk: `logoId`,
  `accentId` og `backdropId` (tom streng, når intet vælges; `logoId` tomt
  betyder, at koden vælger).
- Regel i prompten: vælg det, der passer til opslagets stemning. Tomt er
  fint. Brug ikke samme element i alle opslag; i ugens udkast højst to gange
  pr. uge.
- Et ukendt, arkiveret eller forkert slags id ignoreres. Et forslag fejler
  aldrig på grund af et logo eller element.
- Gælder både ugens udkast og Lav med AI. Ingen nye felter på `posts` eller
  i `AiDraft`; valget er bagt ind i grafikken.

## Pris

Ingen nye AI-kald. Prompten bliver lidt længere (to korte lister).

## Opbevaring

Filerne ligger i `social-media` under `brand/` og er vores egne. Ingen
persondata ud over `created_by` (en af os). Beskrives i
`docs/RETENTION.md`.

## Tests

Én test pr. regel (PROJECT.md):

- worker: `brandFor` bruger AI'ens valg, når det passer til baggrunden,
  ellers en variant, der passer, og ellers intet (teksten "Storvify").
- shared: et element uden placering og et logo med placering afvises af
  skemaet (`CreateBrandAssetSchema`).

Workeren henter kun `ready`-filer (som `libraryPhotos`); det dækkes af
typecheck og den lokale render.

Grafikken verificeres ved at rendere lokalt med testfiler (intet uploades),
og admin med typecheck, lint, build og browseren.

## Docs

- `docs/MARKETING.md`: Bibliotek med logoer og elementer, og reglerne for
  pladserne.
- `docs/BOOK_PIPELINE.md`: prompterne `socialDraftsDaV11` og
  `socialDraftDaV4`.
- `docs/RETENTION.md`: `brand_assets` og filerne under `brand/`.

## Uden for denne spec

- Backdrop i reel og lyd.
- Flere layouts at vælge imellem.
- AI-beskrivelse af logoer og elementer.
- At gemme på opslaget, hvilke filer grafikken brugte.
