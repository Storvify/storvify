# Bogen og afspilleren – UI/UX og funktionel plan i faser

**Mål:** Et tryk på en færdig bog i biblioteket går direkte ind i bogen. Her kan
man lytte, og teksten følger med som "lyrics", eller bare læse. Lytningen er
det primære. Afspilleren ligger som en mini-player i bunden og glider op i
fuld størrelse, når man trykker på den.

**Design:** Canvasset "Lydbogsafspiller"
(https://claude.ai/artifact/NBrFEBrC3Y92qjcsBph4Va). Fem skærme: mobil (bog
med mini-player, afspiller i Lyt, afspiller i Tekst) og desktop (bog med
afspillerbar, afspiller med tekst). Designet bygges præcis, som det står der.

**Erstatter:** `pages/book/ready.tsx` ("Bogen er klar") og pladsholderen
`BookPage section="player"` på `/books/:id/listen`.

## Udgangspunkt i koden (15. nov. 2026)

- **Biblioteket** (`pages/library/library.tsx`): en færdig bog åbner
  `/books/:id/read` (Ready), og hjørnet åbner `/books/:id/listen`
  (pladsholder). `book.audioSeconds` er altid 0 i api'en.
- **Lyd findes kun til smagsprøven:** `audio_tracks` har én teaser pr. bog og
  stemme med tider pr. ord (`SampleWord`: `from`, `to`, `start`, `end`).
  `sample.tsx` har allerede en afspiller med `<audio>` og
  `requestAnimationFrame`, der fremhæver ordet i takt (`ReadAlong`). Den
  logik genbruges.
- **Lyd til hele bogen er ikke bygget.** Planen ligger i
  `docs/superpowers/plans/2026-11-14-book-voicing.md`: tabellen
  `chapter_audio`, én mp3 pr. kapitel, tider pr. ord med `paragraphId`
  (`ChapterWord`) og `GET /books/:id/audio` med status pr. kapitel.
- **Bundmenuen på mobil** er en flydende pille (`fixed bottom-4`) i
  `layout/app-layout.tsx`. Mini-playeren skal stå oven over den.
- **Ikke committet arbejde** ligger i bl.a. `ready.tsx`, `library.tsx` og
  `stages.ts`. Det skal committes, før fase 1 starter.

## Begreber

- **Bogsiden**: `/books/:id`, når bogen er klar (trinnet `ready`). Omslag,
  titel, meta, "Fortsæt med at lytte", "Læs" og kapitlerne.
- **Afspilleren**: et lag over bogsiden. På mobil et ark, der glider op fra
  bunden. På desktop et lag, der glider op over siden. Den har to visninger:
  **Lyt** og **Tekst**.
- **Mini-playeren**: bordeaux-bjælken i bunden (mobil) eller afspillerbaren
  (desktop), mens afspilleren er lukket.
- **Linje**: en sætning i kapitlet. Teksten følger oplæsningen sætning for
  sætning, som lyrics. Det ord, der læses lige nu, fremhæves ikke separat i
  første omgang (se fase 3).

## Fase 0 – Forudsætning: lyd til hele bogen

Ikke en del af denne plan, men afspilleren kan kun spille, når den er bygget.

1. Byg `2026-11-14-book-voicing.md` (opgave 1-7).
2. **Tilføjelse til den plan:** et endpoint, der giver afspilleren et kapitels
   lyd: `GET /books/:id/audio/:chapterId` → `{ url, durationMs, words:
   ChapterWord[] }`. `url` er signeret og kortlivet, som `SampleTrack.url`.
3. `book.audioSeconds` udfyldes ud fra `chapter_audio`, så biblioteket viser
   den rigtige længde.

**Uden fase 0** kan fase 1 og læsningen bygges. Lyt-knapperne skjules så, fordi
bogen ikke har lyd (`audioSeconds === 0`).

## Fase 1 – Bogsiden erstatter "Bogen er klar"

**UI/UX**
- Mobil: tilbage til "Mine bøger", omslaget centreret, titel (Nunito), meta
  "12 kapitler · Lydbog 3 t 40 min", turkis mærke "Læst op med din stemme"
  (kun ved egen stemme; Ida/Mads får deres navn), knapperne "Fortsæt med at
  lytte" (primær) og "Læs" (kant), derefter kapitellisten.
- Desktop: omslag til venstre og tekst til højre, ellers det samme.
- Kapitelrækken: nummer, titel, længde. Det kapitel, man er i, har
  `bg-base-200` og "Afspiller nu · 6:10 tilbage".
- Bog uden lyd: ingen lyt-knap og intet mærke. "Læs bogen" er den primære
  knap.
- Bog, der stadig læses op (trinnet `voicing`): lyt-knappen er slået fra, og
  der står "Bogen læses op · 4 af 12 kapitler". Færdige kapitler kan afspilles.

**Funktionelt**
- **Bygget 15. nov.:** bogsiden (`pages/book/book-home.tsx`) ligger på
  `/books/:id/read`, hvor "Bogen er klar" lå. Så peger `stagePaths.ready`,
  biblioteket, storyflowet og svarene allerede rigtigt, og `/books/:id`
  (indgangen) kan blive ved med at sende videre uden at gå i ring.
  `/books/:id/listen` sender videre til `/read`, og hjørnets lyt-knap går
  direkte til `/read`. `ready.tsx`, `BookPage section="player"` og
  `book.player` er fjernet.
- Fra et kapitel i en færdig bog går "Til kapitlerne" tilbage til bogsiden,
  ikke til gennemlæsningen.
- Fase 2: hjørnets lyt-knap åbner `/books/:id/read?play=1`, der åbner
  afspilleren og starter.
- Lyt-knap, lydbogens længde og stemmemærket er ikke med endnu. Ingen bog har
  lyd (`audioSeconds` er altid 0), så de kommer med afspilleren i fase 2.
- "Læs" åbner afspilleren i Tekst-visningen uden at starte lyden (fase 2).
  Indtil fase 2 er bygget, går "Læs" til den eksisterende læser
  (`/books/:id/review/:number`).
- UI-tekst i `i18n/da.json` og `en.json`.

**Færdig når:** et tryk på en færdig bog i biblioteket lander på bogsiden på
mobil og desktop, og `/read` og `/listen` sender videre. Typecheck og build
er grønne.

## Fase 2 – Afspilleren og mini-playeren

**UI/UX**
- Mini-playeren (mobil): bordeaux, 68 px høj, 24 px hjørner, over bundmenuen.
  Lille omslag, "Kapitel 3 · Titel", den aktuelle sætning som undertitel,
  afspil/pause og en tynd koral fremskridtslinje. Et tryk uden for
  afspil-knappen åbner afspilleren.
- Afspillerbaren (desktop): fast i bunden, 96 px. Venstre: omslag og titel
  (åbner). Midt: −15, afspil, +15 og tidslinje. Højre: hastighed, tekst og
  pil op.
- Afspilleren åbner med et ark, der glider op (`transform` 420 ms,
  `cubic-bezier(0.32, 0.72, 0, 1)`). Den lukkes med pilen ned, Escape eller
  et træk nedad på håndtaget (mobil). Ved `prefers-reduced-motion` toner den
  ind i stedet for at glide.
- Lyt-visningen: stort omslag, kapitlets titel, "Kapitel 3 af 12 · Læst op
  med din stemme", tidslinje med træk, −15, forrige kapitel, afspil, næste
  kapitel, +15, hastighed (0,75 / 1 / 1,25 / 1,5), sovetimer og et tekstkort
  med den aktuelle og den næste sætning. Kortet skifter til Tekst.
- Fanerne "Lyt" og "Tekst" øverst i arket (mobil). Desktop viser begge på én
  gang: betjeningen til venstre og teksten til højre.

**Funktionelt**
- **Én lydkilde for hele appen:** en `PlayerProvider` i `AppLayout` ejer
  `<audio>`-elementet, bog, kapitel, tid, hastighed og om arket er åbent. Så
  fortsætter lyden, når man går rundt i appen, og mini-playeren står på alle
  sider i layoutet, mens der spilles.
- Kapitlets lyd hentes, når kapitlet vælges. Når et kapitel slutter,
  fortsætter det næste færdige kapitel af sig selv.
- Udløber den signerede url, hentes en ny, og afspilningen fortsætter fra
  samme tid.
- Afspilleren er en dialog: fokus flyttes ind ved åbning og tilbage til
  mini-playeren ved lukning. Alle knapper har `aria-label` og er mindst 44 px.

**Færdig når:** man kan starte, pause, spole, skifte kapitel og hastighed og
åbne og lukke arket på mobil og desktop. Lyden fortsætter, når man skifter
side. Det er tjekket i browseren.

**Bygget 15. nov.** (`components/player/`): `PlayerProvider` i `AppLayout`
med ét `<audio>`, mini-playeren og afspillerbaren, arket med Lyt og Tekst
(desktop: begge side om side), tekstkortet og bogsidens lyt-knap,
stemmemærke og kapitler, der kan afspilles. Tekst-visningen fra fase 3 er
med i en enkel udgave: sætningerne følger lyden, ruller på plads, og et tryk
springer derhen. Typerne og api-klienten til fase 0 findes
(`packages/shared/src/book-audio.ts`, `useBookAudio`, `useChapterTrack`), men
api'en svarer ikke på dem endnu. Så har ingen bog lyd, og bogsiden ser ud
som i fase 1. Testet i browseren med kunstig lyd lagt i query-cachen.
Lyden stopper i læseren (`/review/:n`), fordi den ligger uden for layoutet.
Sovetimeren og kapitellisten i arket er ikke med (fase 5).

## Fase 3 – Teksten følger oplæsningen

**UI/UX**
- Tekst-visningen: sætningerne i 26 px (mobil) og 34 px (desktop), fed. Den
  aktuelle sætning er fuld cream, læste sætninger cream/50 og kommende
  cream/62. Teksten ruller blødt, så den aktuelle sætning står i øverste
  tredjedel, og den toner ud foroven og forneden.
- Et tryk på en sætning springer lyden derhen.
- Ruller brugeren selv, holder teksten op med at følge med, og knappen
  "Følg oplæsningen" kommer frem. Et tryk ruller tilbage og følger med igen.
- Linjen "Teksten følger oplæsningen" har en turkis prik (stemme). "Aa"
  skifter mellem tre tekststørrelser.
- **Ren læsning:** åbnes Tekst uden at lyden spiller ("Læs"), står hele
  kapitlet som almindelig tekst i afsnit, uden dæmpning. Afspilleren står
  nederst, så man kan begynde at lytte derfra, hvor man er.

**Funktionelt**
- En ren funktion i `packages/shared` deler et kapitel i sætninger med
  tegnplacering (`paragraphId`, `from`, `to`). En anden finder den aktuelle
  sætning ud fra tiden og `ChapterWord[]`. Én test pr. regel: sætningsdelingen
  og den aktuelle sætning ved en given tid.
- Tiden følges med `requestAnimationFrame`, mens der spilles, som i
  `sample.tsx`, men komponenten tegner kun igen, når sætningen skifter.
- Ordfremhævning (`ReadAlong` fra smagsprøven) kan slås til senere. Den er
  ikke med her, fordi den støjer i store bogstaver.

**Færdig når:** teksten følger lyden sætning for sætning, et tryk på en
sætning springer derhen, og manuel rulning slår følgningen fra og til. Der er
testet med et rigtigt kapitel i browseren.

## Fase 4 – Fortsæt, hvor du slap

**UI/UX**
- Bogsiden: "Fortsæt med at lytte · Kapitel 3". Kapitelrækken viser den tid,
  der er tilbage.
- Biblioteket: en påbegyndt lydbog viser fremskridt på kortet.
- Læsning husker også, hvor man er (kapitel og afsnit).

**Funktionelt**
- Position pr. bog (kapitel, sekund, sidst lyttet) gemmes først i
  `localStorage` på enheden, som læste kapitler i `review.tsx`. Den gemmes
  hvert 5. sekund og ved pause.
- Senere: positionen gemmes i api'en, så den følger brugeren mellem enheder.
  Det kræver en kolonne eller tabel, og så læses `docs/RETENTION.md` først.

**Færdig når:** en genindlæsning eller et nyt besøg fortsætter i samme kapitel
og sekund på samme enhed.

## Fase 5 – Lyd uden for appen og finpudsning

- **Media Session API:** titel, kapitel, omslag og knapper på låseskærmen og i
  kontrolcentret. Spil/pause, ±15 sek. og forrige/næste kapitel.
- **Sovetimer:** 15, 30 eller 45 min eller "slutningen af kapitlet". Den
  toner ud de sidste 5 sekunder.
- **Tastatur på desktop:** mellemrum til afspil/pause og pile til ±15 sek.,
  kun når afspilleren har fokus.
- Tilgængelighed: kontrast på bordeaux er regnet: cream/62 giver 6,2:1 og
  cream/50 giver 4,5:1 (4,46). Det sidste holder kun til stor, fed tekst
  (krav 3:1), så læste sætninger må ikke blive mindre end 24 px. Skærmlæser
  annoncerer kapitelskift, ingen animation ved `prefers-reduced-motion`.

## Rækkefølge og afhængigheder

| Fase | Kræver | Kan bygges nu |
|---|---|---|
| 1 Bogsiden | At det ucommittede arbejde er committet | Ja |
| 2 Afspilleren | Fase 1. Lyd fra fase 0 for at spille rigtigt | UI ja, lyd efter fase 0 |
| 3 Teksten følger med | Fase 2 og `ChapterWord` fra fase 0 | Efter fase 0 |
| 4 Fortsæt | Fase 2 | Efter fase 2 |
| 5 System | Fase 2 | Efter fase 2 |

## Åbne beslutninger

1. **Global mini-player:** skal lyden fortsætte, når man forlader bogen
   (anbefalet, så det er planlagt i fase 2), eller stopper den?
2. **"Læs":** afspillerens Tekst-visning uden lyd (som designet, anbefalet),
   eller den eksisterende læser fra gennemlæsningen?
3. **Position mellem enheder:** nok med `localStorage` til at starte med?
