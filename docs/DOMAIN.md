# Domæne

Forretningsregler for bøger, betaling, gaver og abonnement. AI-pipelinen står i
`docs/BOOK_PIPELINE.md`.

## Bogens livscyklus

Målflowet for `books.status`:

```
draft → preview_interview → preview_writing → preview_ready → awaiting_payment
      → interviewing → facts_review → outline_review → writing → text_review
      → voice_setup → voicing → ready
```

Alt før `awaiting_payment` er smagsprøven (se nedenfor).

`packages/shared/src/status.ts` har i dag en forenklet stillads-version
(`draft, interviewing, writing, editing, generating_audio, ready, failed`). Den
erstattes af målflowet, når pipelinen bygges (#16). Skemaet i `shared` er
sandheden for typerne. Ret begge steder i samme ændring.

## Regler

- **Stripe-webhooks er eneste sandhed for betaling**, aldrig frontend.
- **Før betaling:** kun smagsprøven. Resten af interviewet, story bible,
  disposition og øvrige kapitler kommer efter betaling.
- **AI må kun skrive ud fra den godkendte story bible.** Ingen opdigtede fakta
  om rigtige personer.
- **Tekst låses før lyd.** Lyd er dyr og langsom og må ikke genereres om ved
  hver rettelse (fx 3 gratis genindspilninger af et kapitel).
- **Hvert trin har status**, så det kan fejle og genstartes uden at miste
  betaling eller tidligere arbejde.
- **Prompts versioneres**, og hver bog gemmer hvilken version der blev brugt
  (`books.prompt_version`).
- **Stemme er biometrisk data (GDPR art. 9):** eksplicit samtykke, kun egen
  stemme. Stemmen slettes hos ElevenLabs efter brug, medmindre brugeren vælger
  at gemme den.
- **RLS på `books` og `book_assets` styres via `book_access`.**
- **Rå lyd lever kun, til den er brugt.** Se "Rå lyd" nedenfor.
- **Én Postgres-funktion `can_hold_more_books(user_id)`** bruges overalt: ved
  køb, aktivering og visning.

## Smagsprøve

Brugeren skal opleve produktet, før de betaler, men gratis brugere må koste
mindst muligt. Vi sparer på omfanget, ikke på kvaliteten: smagsprøven bruger
samme modeller og prompts som en betalt bog, ellers viser den ikke det, kunden
køber.

Indhold:

1. En interviewblok om ét emne (fx barndom), ca. 15-20 minutter.
2. Kapitel 1, skrevet ud fra en lille story bible, der kun dækker blokken.
   Faktatjekket kører som normalt.
3. 30-60 sekunders oplæsning af kapitlets begyndelse med brugerens egen stemme.

Regler:

- **Start uden konto.** Brugeren starter som anonym Supabase-bruger med
  Cloudflare Turnstile. Konto kræves, før kapitel 1 skrives ("Hvor skal vi
  sende dit kapitel?"). Den anonyme bruger knyttes til kontoen, så svarene
  følger med.
- **Anonyme brugere, der ikke opretter konto, slettes med deres data efter 30
  dage.**
- **Én smagsprøve pr. konto.** En gavemodtager har en betalt bog og springer
  smagsprøvens grænser over.
- **Loft over interviewblokken:** maks antal svar og minutter lyd.
- **Hårdt loft i `ai_usage` pr. smagsprøve** (fx $1,50). Rammes det, stopper
  AI-kaldene.
- **Kapitlet kan læses, ikke laves om.** Ingen PDF eller download før betaling.
- **Stemmen kræver eksplicit samtykke**, også i smagsprøven. Køber brugeren
  ikke inden for 30 dage, slettes stemmen hos ElevenLabs.
- **Intet smides væk ved køb.** Interviewblokken, kapitel 1 og stemmen genbruges
  i den betalte bog. Kapitel 1 skrives kun om, hvis den valgte disposition ikke
  starter med blokkens emne.

Forventet pris pr. smagsprøve ca. $0,60-0,85 (4-6 kr.), hvoraf stemmen er
halvdelen. Udregning i `docs/BOOK_PIPELINE.md`.

## Rå lyd

Rå optagelser af folks livshistorier er det mest følsomme, vi har. Når de er
skrevet ned og stemmen er klonet, har de ingen værdi for bogen, så de slettes.

```
interviewblok (lyd) → transskription + klon → rå lyd slettes → kapitel 1
  → teaser med egen stemme → betaling → resten af interviewet → AI skriver
  → teksten låses → hele bogen læses op med samme klon
```

- Hvert lydsvar transskriberes med ElevenLabs Scribe, og transskriptionen
  gemmes uændret. Al AI (story bible, disposition, kapitler, faktatjek og Jev)
  kører på teksten, aldrig på lyden.
- Stemmen klones fra interviewets lydsvar, ikke fra en separat optagelse. Det
  kræver eksplicit samtykke til stemmekloning (GDPR art. 9), givet under
  interviewet og adskilt fra andre samtykker.
- Kloningen sker i smagsprøven, før betaling. Gavemodtagere springer
  smagsprøven over, og for dem klones stemmen, så snart deres interview har
  nok god lyd. Hvordan, står i `docs/BOOK_PIPELINE.md`.
- **Fallback:** er lyden ikke god nok, har brugeren ikke givet samtykke, eller
  kan de ikke lide klonen, bruges den korte guidede optagelse.
- **Rå lyd slettes fra Storage**, når svaret er transskriberet og stemmen er
  klonet, eller brugeren har sagt nej til kloning. **Senest 7 dage efter
  upload uanset hvad**, så et fejlet job ikke efterlader lyd.
- Efter betaling genbruges klonen fra smagsprøven. Når teksten er låst, læses
  hele bogen op med den. Den rå lyd bruges aldrig igen.
- Transskription og tekst gemmes, så længe bogen findes.
- Stemmen hos ElevenLabs følger reglerne ovenfor: slettes efter brug, medmindre
  brugeren vælger at gemme den, og efter 30 dage, hvis brugeren ikke køber.
- Anonyme brugere, der ikke opretter konto, slettes med alle data efter 30
  dage (se "Smagsprøve").

Vil vi senere tilbyde "gem de originale optagelser" (fx i abonnementet), er det
et opt-in med eget samtykke, og det gælder kun nye optagelser.

**Bygget:** lydsvar gemmes i den private bucket `audio`, og workeren sletter
hver time alle filer i bucket'en, der er ældre end 7 dage (også filer uden et
svar). Transskription, kloning og sletning lige efter brug kommer med #14 og
#18.

## Bibliotek og abonnement

- Bibliotekstælling = aktive rækker i `book_access` (role creator for egne
  bøger + recipient). Bøger givet væk tæller ikke hos giveren.
- 0-2 bøger: gratis. 3+ bøger: 29 kr./md. eller 228 kr./år.
- Ophører abonnementet, får bøger over 2 `archived_at` og låses. De slettes
  aldrig og gendannes ved genoptagelse.
- Gaveaktivering går altid igennem. Over grænsen får brugeren en frist (fx 30
  dage).

## Sletning af en bog

- Kun skaberen kan slette en bog, fra ⋯-menuen på bogkortet og efter en
  bekræftelse.
- Sletningen er en soft delete: `books.deleted_at` sættes, og bogen skjules
  straks for alle med adgang. Den tæller ikke med i biblioteket.
- Workeren sletter bogen helt efter `DELETED_BOOK_PURGE_DAYS` (30). Svar,
  transskriptioner, opsætning, jobs og `ai_usage` følger med via cascade. Rå
  lyd er allerede væk efter 7 dage.
- Stemmen hører til brugeren og ikke til bogen, så den slettes ikke med.
- Ikke afklaret endnu: hvad en modtager af en gave kan (fjerne bogen fra sit
  eget bibliotek?), og om en betalt bog eller en bog givet væk kan slettes.

## Gavekort

- Kode: lang, tilfældig, engangs.
- Rate-limit på aktiveringsendpointet.
- NFC-kortet indeholder kun en URL, fx `storvify.dk/g/{code}`. Al validering
  sker server-side.
- Ved aktivering oprettes `book_access` med role recipient.

## Delte bøger

Privat (standard), kun med link, eller offentlig. Vises på
`storvify.com/b/{slug}`.

## Datamodel

Bygget (#10): `profiles`, `books`, `book_access`, `generation_jobs`, `ai_usage`
og `can_hold_more_books()`. Også `interview_sessions` og `interview_messages`
(kun id, emne, tekst og lyd indtil videre). Skemaet i `packages/db` er sandheden. Resten
oprettes med den feature, der bruger dem.

| Tabel | Felter |
| --- | --- |
| `profiles` | alle brugere, gratis. `locale` styrer UI, mails og fakturaer |
| `books` | creator_id, template, template_version, recipient_info (jsonb), status, language, prompt_version |
| `interview_sessions` | book_id, phase, completeness (0-100), coverage (jsonb) |
| `interview_messages` | session_id, topic_key, content (tekst eller rå transskription), audio_path, audio_duration_ms, audio_deleted_at. role kommer med AI-spørgsmålene |
| `story_bibles` | book_id, facts (jsonb), version, approved_at |
| `book_outlines` | book_id, title, chapters (jsonb), approved_at |
| `book_chapters` | book_id, index, content (jsonb), status, version, locked_at |
| `voices` | user_id, elevenlabs_voice_id, consent_at, sample_url, deleted_at |
| `audio_tracks` | chapter_id, url, timestamps (jsonb), voice_id |
| `generation_jobs` | book_id, step, status, attempts, error |
| `ai_usage` | job_id, step, model, input_tokens, output_tokens, cost, confidence |
| `book_assets` | fotos, omslag, PDF i Storage |
| `orders` | stripe_session_id, antal bøger, beløb |
| `gift_cards` | code, book_id, purchaser_id, type (digital / nfc), status (active / redeemed), redeemed_by, redeemed_at |
| `book_access` | book_id, user_id, role (creator / recipient), archived_at |
| `subscriptions` | user_id, stripe_id, plan (monthly / yearly), status, period_end |

## Faser

- **MVP:** bruger, guidet interview, bogproduktion (tekst + egen stemme), køb
  af bog, digitalt gavebevis, aktivering.
- **Fase 2:** abonnement, arkivering, PDF/print, admin.
- **Fase 3:** NFC-gavekort, React Native-app, flere bidragydere til samme bog.
