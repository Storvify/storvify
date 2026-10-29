# Domæne

Forretningsregler for bøger, betaling, gaver og abonnement. AI-pipelinen står i
`docs/BOOK_PIPELINE.md`.

## Bogens livscyklus

Målflowet for `books.status`:

```
draft → interviewing → facts_review → outline_review → preview
      → awaiting_payment → writing → text_review → voice_setup → voicing → ready
```

`packages/shared/src/status.ts` har i dag en forenklet stillads-version
(`draft, interviewing, writing, editing, generating_audio, ready, failed`). Den
erstattes af målflowet, når pipelinen bygges (#16). Skemaet i `shared` er
sandheden for typerne. Ret begge steder i samme ændring.

## Regler

- **Stripe-webhooks er eneste sandhed for betaling**, aldrig frontend.
- **Før betaling:** kun interview, disposition og første kapitel som preview.
  Resten genereres efter betaling.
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
- **Én Postgres-funktion `can_hold_more_books(user_id)`** bruges overalt: ved
  køb, aktivering og visning.

## Bibliotek og abonnement

- Bibliotekstælling = aktive rækker i `book_access` (role creator for egne
  bøger + recipient). Bøger givet væk tæller ikke hos giveren.
- 0-2 bøger: gratis. 3+ bøger: 29 kr./md. eller 228 kr./år.
- Ophører abonnementet, får bøger over 2 `archived_at` og låses. De slettes
  aldrig og gendannes ved genoptagelse.
- Gaveaktivering går altid igennem. Over grænsen får brugeren en frist (fx 30
  dage).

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
og `can_hold_more_books()`. Skemaet i `packages/db` er sandheden. Resten
oprettes med den feature, der bruger dem.

| Tabel | Felter |
| --- | --- |
| `profiles` | alle brugere, gratis. `locale` styrer UI, mails og fakturaer |
| `books` | creator_id, template, recipient_info (jsonb), status, language, prompt_version |
| `interview_sessions` | book_id, phase, completeness (0-100), coverage (jsonb) |
| `interview_messages` | session_id, role, content, audio_url |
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
