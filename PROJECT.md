# PROJECT.md

Repo-specifikke regler for Storvify. Læses i hver session.

## Domæne

Storvify laver personlige bøger om et menneskes liv. Brugeren bliver
interviewet (mest med stemmen), AI skriver bogen ud fra svarene, og bogen kan
læses op med brugerens egen klonede stemme. Bøger købes og gives som gave via
et gavebevis. Statusser, betaling, gavekort og abonnement → `docs/DOMAIN.md`.

## Projektets egne referencer

Supplerer tabellen i `CLAUDE.md`. Læs kun når udløseren passer.

| Fil | Læs før du |
|------|----------------|
| `docs/BOOK_PIPELINE.md` | Rører interview, story bible, disposition, kapitelskrivning, faktatjek, prompts eller et AI-kald (Claude, Jev, ElevenLabs) |
| `docs/STORY_FLOW.md` | Rører velkomst, opsætning af en ny bog, bogens trin eller fremskridt i procent |
| `docs/BOOK_FLOWS.md` | Tilføjer en bogtype eller fortællemetode, eller laver noget, der skal opføre sig forskelligt efter bogtype |
| `docs/RETENTION.md` | Gemmer eller sender brugerdata på en ny måde (ny tabel, fil, kolonne eller tredjepart), sletter noget, eller trækker en migration sammen |
| `docs/DEPLOYMENT.md` | Rører env-variabler, Dockerfiles, GitHub Actions, Coolify eller serveren |
| `docs/MARKETING.md` | Rører opslag, kampagner, udkast til sociale medier, brand-hjernen eller samtykke til markedsføring |

`docs/BACKLOG.md` findes ikke. Backloggen er GitHub-issues (M1-M8 med
sub-issues) i `Storvify/storvify`. `docs/STYLEGUIDE.md` har klientreglerne,
der ikke står i designsystemet (ikoner, ark og modaler, afspilleren).

## Kilde til sandhed

Repoet er sandheden for det, der er besluttet og bygget. Notion (siden
"Storvify") er til idéer, forretning og brugerrejse. Siger de to noget
forskelligt om teknik, vinder repoet, og Notion rettes.

## Start lokalt

| Kommando | Starter |
|------|----------------|
| `pnpm dev` | Alt undtagen mobilappen |
| `pnpm dev all` | Alt |
| `pnpm dev app` | Webapp, api og worker |
| `pnpm dev mobile` | Mobilapp (Metro), api og worker |
| `pnpm dev app mobile` | Begge apps, api og worker |
| `pnpm dev web admin` | Kun de nævnte apps og api |

## Tests

Test det, en bruger eller kalder kan observere, ikke hvordan koden gør det. Én
test pr. regel eller fejl, ikke én pr. funktion, og ingen test der brækker når
internals ændres uden at adfærden gør. Spring tests over for kode uden logik
(pass-through, ren markup, config, typer); typecheck og build dækker dem. En
fejlrettelse får én regressionstest, der fejler før rettelsen. Det her vinder
over skills, der presser på for flere tests, TDD-skills inklusive.

## Faldgruber

- **Claude må committe på `develop`.** Commit, når en ændring er færdig og
  tjekket, og kun de filer, der hører til den: flere sessioner kan arbejde i
  mappen samtidig. Push, merge, tag og release kun, når udvikleren beder om det.
- **Arbejd på `develop`, og kom til `main` med en pull request.** `main` er
  det, der kører live, og hvert merge dertil udrulles. Ingen worktrees eller
  spekulative branches ud over `develop`. Parker aldrig arbejde i en stash,
  commit det.
- **Hver udgivelse får sit eget versionstag.** Find den seneste med
  `git fetch --tags && git tag -l 'v*' --sort=-v:refname`. Ny funktion: mellemste
  tal op, ren rettelse: sidste tal op. Skriv versionen i pull requestens titel.
  Efter merget tagges merge-commitet på `main` med `vX.Y.Z` (`git tag -a`), og
  der laves en GitHub-release fra tagget. Tag aldrig `develop`, og flyt eller
  genbrug aldrig et tag. `submission-v0.1.0` er den afleverede opgave: det
  tæller ikke med i versionerne og må aldrig flyttes eller slettes. Mobilappens
  `version` følger butikkerne, ikke tagget (`docs/DEPLOYMENT.md`).
- **Ingen værdier i env-filer.** Alle værdier ligger i Infisical (projekt
  "Storvify", EU). `.env.schema` beskriver kun nøglerne, og `.env.local` har kun
  de fire `INFISICAL_*`-bootstrapnøgler. En ny nøgle tilføjes med `=infisical()`
  i rodens `.env.schema`, i pick-listen i hver app der bruger den, og i
  Infisical under både Development og Production. Detaljer og varlock-fælder →
  `docs/DEPLOYMENT.md`.
- **En nøgle i schemaet er påkrævet.** Tilføj den først i samme ændring som
  koden, der bruger den, ellers kan api'en ikke starte uden en værdi ingen
  bruger.
- **web og app bundler alt, de importerer.** En hemmelig nøgle (Supabase
  secret, Anthropic, TypeSafe, ElevenLabs, Stripe) må kun stå i pick-listen for
  `apps/api` eller `apps/worker`.
- **Al forretningslogik går gennem `apps/api`.** Next (`apps/web`) laver ingen
  AI-kald og ingen skrivning til databasen. RLS er et ekstra lag, ikke
  adgangskontrollen.
- **Skemaændringer udvides og trækkes sammen i separate migrationer, ét deploy
  fra hinanden.** Tilføj kolonnen, ship kode der skriver begge, fjern den gamle
  i en senere migration. Browsere holder gamle bundles, og App Store-builds
  lever i måneder.
- **Kun PostHog (EU) og Meta Pixel, og intet før samtykke, der gemmer noget
  i browseren.** På landingen tæller PostHog besøgende uden cookies (intet
  gemmes) og kun sidevisninger. Meta Pixel og Conversions API (via api'en)
  kører kun på landingen, efter et ja i cookiebanneret (`sv_marketing`), og
  kun når `META_PIXEL_ID` er sat; Meta får aldrig mail, navn eller bogens
  indhold (besluttet 4. dec. 2026). I appen kun efter analyse-samtykket (samtykke
  3, `docs/DOMAIN.md`): tekst maskeret, ingen optagelse af interview,
  transskription, bogtekst, stemmeprøve eller afspiller, og brugeren kendes kun
  på profil-id. Ellers kører der ingen scripts ved siden af brugerens session
  på `my.storvify.com`, undtagen Stripe.js på betalingssiden
  (`/books/:id/buy`, og `/books/:id/pay`, når en voksen betaler for en andens
  bog), hentet med `@stripe/stripe-js/pure`, så det først
  indlæses dér (besluttet 23. nov. 2026). Mobilappen bruger Stripes SDK, og kun
  på betalingsskærmen (besluttet 22. dec. 2026). Smagsprøven åbner kun forbindelsen
  til Stripe i forvejen (`preconnect`, intet script, ingen cookies), så længe
  bogen ikke er betalt (besluttet 27. nov. 2026). Trinene i bogens flow måles
  server-side fra api'en. Besluttet 19. nov. 2026; landingen tilføjet 21. nov.
  2026.
- **Tekst er dansk.** Kommentarer, commit-beskeder og docs skrives på dansk.
  UI-tekst ligger i oversættelsesfiler (da/en), aldrig hardcoded.
