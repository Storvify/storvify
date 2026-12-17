# Mobilappen i mål: plan og opdeling i agenter

17. dec. 2026. Afløser arbejdet i projektets tråde. De otte patches derfra er
flettet ind i `main` lokalt, så herfra sker alt i det lokale repo.

## Mål

Man kan gå hele vejen på en iPhone: log ind, opret en bog, fortæl, tjek fakta,
hør smagsprøven, læs igennem, og læs og lyt til den færdige bog. Appen ligger
i TestFlight, så den kan prøves på telefonen undervejs.

**Færdig når:** hele flowet er gået igennem i iOS-simulatoren og på Marcs
telefon fra TestFlight. Koden skrives til både iOS og Android, men Android
køres og rettes bagefter.

## Hvor appen står

| Del | Status |
|---|---|
| Login, opret konto, glemt kode, velkomst | Bygget |
| Ny bog: type, periode, emner | Bygget |
| Storyflow og interview med optagelse | Bygget |
| Indstillinger | Bygget, undtagen mail, adgangskode og slet konto |
| Bibliotek | Enkel liste. Tom side sender til web, selv om en bog nu kan oprettes i appen |
| Fakta, gennemlæsning, smagsprøve, bogside, Fortæl frit | Pladsholder ("åbn på web") |
| Svar, emner, disposition, læser, afspiller | Findes ikke |
| Gaver, ordrer, hjælp, familie | Findes ikke |

Typecheck er grøn. Intet af det nye er prøvet i en simulator, og den
iOS-build, der ligger på Macen, er fra 13. dec. og mangler optagelse og Sentry.

## Sådan arbejder agenterne

- **Tech lead er hovedsessionen.** Den laver fase 0, starter de andre, læser
  deres ændringer igennem og tester. Hver agent er sin egen session i appen,
  som Marc kan åbne, følge og stoppe.
- **Kun tech lead rører simulatoren.** Én ad gangen, iPhone 17 Pro. Agenterne
  tjekker med typecheck, lint og en iOS-bundle (`expo export`).
- **Samme mappe, ingen worktrees, ingen branches, ingen commits** (`PROJECT.md`).
  Derfor ejer hver agent sine egne filer, og højst tre skriver skærme samtidig.
- **Marc committer efter hver fase**, så en fejl kan rulles tilbage.

### Filer, flere ville ramme

| Fil | Regel |
|---|---|
| `(app)/_layout.tsx`, `package.json`, `pnpm-lock.yaml` | Kun tech lead. Ruter og pakker lægges ind i fase 0 |
| `app.config.ts`, `eas.json` | Kun TestFlight-agenten, når fase 0 er slut |
| `components/ui/*`, `components/book/*` | Må bruges. Ændringer går gennem tech lead |
| `icons.tsx` | Fase 0 tilføjer de ikoner, webskærmene bruger |
| `app.da.json`, `app.en.json` | Genbrug webbens nøgler. Nye nøgler kun under `mobile.<område>.*`, med små rettelser, aldrig hele filen |
| `packages/shared`, `packages/api-client`, `apps/api` | Kun efter aftale med tech lead |

### Regler i hver brief

- Webskærmen på mobilbredde er facit for adfærd og tekst. Del logik, ikke UI.
- Læs `docs/STYLEGUIDE.md` ("Mobil") og det afsnit i `docs/STORY_FLOW.md`,
  skærmen hører til.
- Målgruppen er primært 60+: brødtekst 18, store trykflader, tekstskala og høj
  kontrast skal virke. Stemmen først.
- Logik, der i dag ligger i `apps/app/src/lib`, og som mobilen også skal bruge,
  meldes til tech lead. Den kopieres ikke.
- Androids tilbageknap og tastatur tænkes ind fra start.

## Fase 0: få appen til at køre (tech lead, alene)

1. Marc committer det, der ligger nu (165 filer), uden de to `.patch`-filer i
   roden. → tjek: `git status` er ren bortset fra dem.
2. Marc opretter `SENTRY_DSN_MOBILE` i Infisical under Development og
   Production. Uden den starter appen ikke. → tjek: `varlock load` er gyldig.
3. Læg ruter for alle manglende skærme ind, bag velkomst-vagten, og installér
   de native pakker, fase 1 og 2 skal bruge. Nye native pakker senere kræver
   et nyt build, så listen laves færdig her.
4. Byg appen til simulatoren. → tjek: den starter uden fejl.
5. Gå det byggede igennem: login, velkomst, ny bog, storyflow, interview. Ret
   det, der fejler.
6. Tjek live-opdateringerne særskilt. Api-klienten bruger `TextDecoderStream`,
   som måske ikke findes i React Native. Mangler den, opdaterer ventetiderne
   sig ikke.
7. Find eller lav testbøger i dev på hvert trin (fakta, smagsprøve,
   gennemlæsning, færdig), så skærmene kan prøves uden at fortælle en hel bog.

**Porten til fase 1:** appen kører i simulatoren, og Marc har committet.

## Fase 1: fire agenter samtidig

### A. TestFlight

Får appen på telefonen så tidligt som muligt, så de andre skærme kan prøves
der, når de kommer.

- **Ejer:** `app.config.ts`, `eas.json`, afsnittet "Mobilappen" i
  `docs/DEPLOYMENT.md`.
- **Gør:** EAS-projekt, signering gennem EAS (Macen har ingen
  signeringscertifikater), env til production, ikon og
  krypteringserklæring efter Apples krav, første build og upload. Slår EAS
  Update til, så nye skærme kan sendes til telefonen uden et nyt build, så
  længe der ikke er ny native kode.
- **Tjekker:** at builden rammer `api.storvify.com`, og at prod-api'en har de
  endpoints, appen bruger. Ellers skal `main` deployes først.
- **Marc gør selv:** logger ind på Expo og Apple, godkender oprettelsen af
  app og projekt, lægger `SENTRY_AUTH_TOKEN` og Infisical-nøglerne i EAS og
  inviterer testere. Agenten giver kommandoerne én ad gangen.
- **Færdig når:** Marc har åbnet appen fra TestFlight og er logget ind.

Intern test (folk med adgang i App Store Connect) kræver ikke Apples review.
Test med folk udefra gør. Appen bruger produktion, så bøger lavet i
TestFlight er rigtige bøger.

### B. Fakta og svar

- **Ejer:** `books/[id]/facts.tsx`, `topics.tsx`, `answers/`,
  `features/facts/`, `features/answers/`.
- **Facit:** `pages/book/facts.tsx`, `answers.tsx`, `topics.tsx`.
- **Færdig når:** fakta kan rettes, fjernes og godkendes, svar kan læses og
  rettes, og interviewets links til "Dine svar" bliver i appen.

### C. Disposition og gennemlæsning

- **Ejer:** `books/[id]/outline.tsx`, `review/`, `features/review/`.
- **Facit:** `pages/book/outline.tsx`, `review.tsx`, `chapter-request.tsx`.
- **Færdig når:** kapitler kan læses, der kan bedes om en ændring på et
  afsnit, ændringen kan godkendes eller afvises, og bogen kan godkendes.

### D. Bogside, læser og afspiller

- **Ejer:** `books/[id]/read/`, `features/player/`, `features/reader/`.
- **Facit:** `pages/book/book-home.tsx`, `reader.tsx`, `components/player/`,
  "Afspilleren" i `docs/STYLEGUIDE.md`.
- **Færdig når:** lyden fortsætter mellem skærme, i baggrunden og på låst
  skærm med knapper, teksten følger lyden, og hastighed og plads huskes.
  Offline-download er ikke med.

**Porten til fase 2:** tech lead har læst ændringerne og prøvet B, C og D i
simulatoren, én skærm ad gangen. Marc committer, og A sender en opdatering til
telefonen.

## Fase 2: to agenter samtidig

### E. Smagsprøve og egen stemme

Venter på D, fordi smagsprøven bruger afspilleren.

- **Ejer:** `books/[id]/sample.tsx`, `features/sample/`, `features/voice/`.
- **Facit:** `pages/book/sample.tsx`, `own-voice.tsx`,
  `voice-consent-dialog.tsx`, "Samtykke" og "Stemmen" i `docs/DOMAIN.md`.
- **Færdig når:** kapitel 1 kan læses og høres, stemmeprøven kan optages efter
  samtykke, og "Køb bogen" åbner betalingen på web. Når man vender tilbage,
  viser appen, at bogen er købt.

### F. Bibliotek og Fortæl frit

- **Ejer:** `(app)/index.tsx`, `books/[id]/memories.tsx`,
  `features/library/`, `features/memories/`.
- **Facit:** `pages/library/library.tsx`, `pages/book/memories.tsx`,
  `book-menu.tsx`.
- **Færdig når:** man kan starte en bog fra biblioteket, fortsætte hvor man
  slap, omdøbe, skifte farve og slette, og Fortæl frit virker med stemmen.

## Fase 3: samlet test (tech lead)

1. Hele flowet i simulatoren, på dansk og engelsk, lys og mørk, og med største
   tekst.
2. Det, simulatoren ikke kan vise, prøver Marc på telefonen: rigtig mikrofon,
   optagelse med låst skærm, opkald midt i en optagelse, intet net og lyd i
   høretelefoner.
3. Ret fejl, opdatér docs, ny build til TestFlight.

Derefter Android: Marc kører den og samler rettelser, som tages samlet.

## Ikke med nu

- **Kræves før App Store, men ikke til TestFlight:** slet konto i appen og
  beslutningen om køb i appen (#39). Køb på web er valgt til test, ikke
  endeligt. Apples regler tjekkes, før der sendes til review (#40).
- **Senere:** push og universal links (#38), gaver, ordrer, hjælp og familie.
  De åbner på web.

## Risici

- **`my.storvify.com` lå bag Cloudflare Access 10. dec.** Er den det stadig,
  kan testere uden adgang ikke købe eller åbne web-siderne fra appen.
- **Delt arbejdsmappe.** En halvfærdig fil hos én agent kan give en typefejl
  hos en anden. Agenter retter kun fejl i egne filer og melder resten.
- **Native pakker, der kommer til efter første build,** kræver et nyt build i
  TestFlight. Derfor lægges de ind i fase 0.
