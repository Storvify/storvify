# Story flow

Vejen fra første login til en færdig bog, set fra brugeren: skærme, ruter,
data og hvordan vi måler, hvor langt bogen er. AI-delen (interview, story
bible, skrivning) står i `docs/BOOK_PIPELINE.md`, forretningsreglerne i
`docs/DOMAIN.md`. Hvordan flowet skal kunne variere efter bogtype og
fortællemetode står i `docs/BOOK_FLOWS.md`.

**Stemmen først.** Brugeren fortæller sin historie med stemmen. Man kan
skrive i stedet, men indtaling er det primære. Tekster og trinnavne må derfor
ikke få det til at lyde, som om brugeren skal skrive. Når AI'en skriver bogen,
er det noget, vi gør ("Bogen bliver til").

Flowet bliver lavet om undervejs. Det, der står under **Bygget**, er sandheden
for koden i dag. Det, der står under **Plan**, er et udkast og ikke besluttet.

## Bygget

### Forløb

```
login / opret konto
  → /welcome            navn, fødselsdag og vilkår (kun første gang, påkrævet)
  → /books/create       opsætning: bogtype
  → /books/create/topics?type=   emnerne (kun bogtyper med emnekatalog)
  → /books/:id/interview     interviewet i fuld skærm (direkte efter emnetrinnet)
  → /books/:id/story    storyflowet: "Overblik" (når bogen åbnes fra biblioteket)
       ?guide=1-3       mini-guiden som modal oven på (første gang, eller via ?-knappen)
```

- **`/welcome`** ligger i samme ramme som login (`AuthShell`), så den føles som
  sidste trin af tilmeldingen. Fornavnet er udfyldt fra Google eller Apple,
  hvis vi har det. Fluebenet for samtykke 1 (fortællingen) er påkrævet og
  gemmes med tidspunkt og version i `profiles.story_consent_at` og
  `story_consent_version`. Vilkårene accepteres med "Fortsæt" (linjen over
  knappen), og tidspunktet gemmes i `profiles.terms_accepted_at`. "Fortsæt" er
  låst, til alt er udfyldt. En bruger uden samtykke 1 sendes til velkomsten
  igen. Der er ingen vej udenom, kun "Log ud". Siden har kun det nødvendige:
  overskrift, to felter, to flueben og én linje om vilkår. Bogomslaget og de
  forklarende tekster er fjernet (26. dec. 2026).
- **`RequireProfile`** står om alle sider bag login. Mangler navn, fødselsdag
  eller accept af vilkår (`isProfileComplete`), sendes brugeren til
  `/welcome`, uanset hvilken adresse der åbnes.
- **Mobilappen** har den samme velkomst (`apps/mobile/src/app/(app)/welcome.tsx`)
  med de samme tekster, flueben og regler, og `(app)/_layout.tsx` gør det,
  `RequireProfile` gør på web. Fødselsdagen vælges med telefonens egen
  datovælger (hjulet i et ark på iOS, kalenderen på Android), der starter i 1960.
  Samtykket, vilkårene og privatliv åbner som et ark i appen. Bagefter kommer
  brugeren til biblioteket, fordi en bog endnu ikke kan oprettes på mobilen.
  Apple sender kun navnet ved første login, så appen gemmer det i brugerens
  metadata, og velkomsten kan foreslå fornavnet. Bygget 13. dec. 2026.
- **Opsætningen** er i fuld skærm uden header (designet "Storvify -
  Start/StoryFlow"). Den viser ikke trin og fremskridt, kun en tilbagepil til
  overblikket, som kun vises, når brugeren har bøger. På emnetrinnet står
  "Tilbage" til bogtypen, lidt mindre, til venstre for "Begynd din historie" i højre side på tablet og
  desktop; på mobil går pilen øverst til bogtypen i stedet. "Begynd din
  historie" på emne- og periodetrinnet går direkte til det første interview,
  ikke til overblikket (30. nov. 2026). Knappen på bogtypen hedder "Begynd din
  historie", når bogen oprettes med det samme (bogtyper uden emnetrin), og går
  til overblikket. Trin og fremskridt hører til interviewet.
  På emnetrinnet står "Jeg vælger selv" først og er valgt på forhånd uden
  emner; et lille "Ny"-mærke øverst til højre på "Hjælp mig på vej" viser,
  at vi også kan hjælpe med at vælge, til det første emne er valgt (26. nov. 2026).
  "Tilpas emnerne selv" under forslagene tager forslagene med.
  Titlen på bogtypen og emnerne står i midten af headeren i stedet for over
  indholdet. På emnetrinnet viser en lille hoppende pil i en svag cirkel over
  knapperne, at listen fortsætter, når den går ned under dem, til man
  scroller. På mobil står de fire bogtyper i én række uden overskrifterne
  (27. nov. 2026).
  Spørgsmålet om oplæsning er fjernet: oplæsning med egen stemme er
  udgangspunktet, og samtykket til stemmekloning spørges om før mini-guiden (se
  **Samtykke** under Plan).
- **"Ny bog"** i headeren og på overblikket går til `/books/create`.
- **Dashboardet uden bøger.** Har brugeren ingen bøger, viser overblikket (`/`)
  et eksempel på "Fortsæt hvor du slap" med dummy-indhold, mærket "Eksempel",
  og knappen starter den første bog. Når turen er slut, forsvinder
  eksemplerne, og der står boksen "Din første bog" med samme knap
  og en nedtonet bog under "Dine bøger"
  (26. dec. 2026; `examples` i `library.tsx` og `library-screen.tsx`
  bestemmer det). Der er ingen redirect til
  `/books/create` længere (ændret 26. nov. 2026, #120).
- **Onboarding (#119).** Første gang en ny bruger kommer ind i dashboardet
  (`profiles.onboarded_at` er null): en velkomst med en video helt ud til
  kanten, "Dit liv, fortalt som en bog" og "Sådan bliver din bog til" med de
  fire trin fra #128 (åben på desktop, sammenklappet på mobil). "Opret min bog" går til
  `/books/create`, og turen kommer, første gang man er tilbage på overblikket
  (26. dec. 2026). Har brugeren allerede en bog, springes velkomsten over, og
  turen vises med det samme. "Ikke nu" viser turen: "Ny bog", "Fortsæt hvor du
  slap", "Din bog" (den første bog i listen) og profilmenuen. Har brugeren
  ingen bøger, viser biblioteket eksempelbogen "Mit liv" både i "Fortsæt hvor
  du slap" og som et nedtonet bogkort mærket "Eksempel", og turen peger på
  dem med en tekst om, hvad de viser, når man er i gang.
  Billedet øverst åbner videoen i en stor afspiller, der lukker af sig selv,
  når videoen er færdig. Betjeningen ligger inde i videoen og er kun
  afspil/pause, tidslinjen og tiden tilbage. Velkomsten har intet kryds og lukker ikke ved klik
  udenfor; Escape lukker det hele. Turen kan springes over på hvert trin. Temaet
  er ikke en del af onboardingen; Lys er standard, og det skiftes under
  Indstillinger (ændret 4. dec. 2026). `POST /me/onboarded` sættes, når
  velkomsten lukkes, eller turen er slut eller springes over, så det følger
  brugeren på alle enheder. Brugere fra før 26. nov. 2026 er markeret som onboardet. Komponenten er
  `components/onboarding/onboarding.tsx`, og målene er elementer med
  `data-tour`. Videoen er en demovideo fra Pexels i
  `apps/app/public/onboarding/intro.mp4`, til vi har vores egen.
- **`/books/:id/facts`** er trinnet `facts` (designet "Tjek fakta"): "Har vi
  forstået det rigtigt?". Mens AI'en læser, venter man i overblikket som ved
  kapitel 1: scenen med bogen står i kortets sted, og trinnet Fakta viser
  linjen med tre trin (se **Ventetid og bund** nedenfor). "Gør klar til
  bogen" går dertil, og `/facts` sender dertil, så længe der læses (flyttet
  26. nov. 2026). Venter man i overblikket, når fakta bliver klar, går man
  selv videre til `/facts`. Åbnes bogen fra biblioteket, mens fakta venter
  på at blive tjekket, går den direkte til `/facts` (7. dec. 2026). Fakta hentes igen hvert 3. sekund. Kan vi ikke få en
  historie ud af nok af svarene (volapyk-tjekket, `docs/BOOK_PIPELINE.md`,
  fase 2), går bogen tilbage til interviewet: overblikket viser boksen "Se
  lige nogle af dine svar igennem" øverst med "Se de markerede svar", og i
  "Dine svar" står "Kunne ikke læses" ved emnet og "Det her kunne vi ikke
  få en historie ud af" ved svaret, til det er rettet. Boksen står, så længe
  et svar er markeret. I Fortæl frit står boksen på minder-siden, og de
  markerede minder er mærket i listen. Derefter retter og godkender brugeren
  ("Det passer"). På desktop står de markerede fakta i et kort til venstre
  og resten i et gitter til højre. Citater vises kun, hvis de er markeret:
  der er intet at rette i dem, og koden har tjekket, at de står ordret. Tilbage-linket på fakta og disposition går
  til bogens overblik (storyflowet, eller minderne i Fortæl frit), ikke til
  bogreolen. Knappen "Gør klar til
  bogen" erstatter "Fortsæt" i storyflowet, når der er fortalt nok til en bog
  (alle emner har et svar, og bogen er 70 % fuld, `enoughForBook`), og
  står på minder-siden, når minimum er nået.
- **`/books/:id/outline`** er trinnet `outline`. Det starter af sig selv, når
  fakta er godkendt. Opus vælger formen, og kapitel 1 skrives af sig selv
  bagefter (trinnet `sample`, vores tur). Ventetiden for begge står i
  overblikket (storyflowet), ikke på en side for sig (besluttet 23. nov.
  2026): trinnet "Smagsprøve" med en levende prik og et kort med "Lægger bogens kapitler",
  "Skriver kapitel 1" og "Klar til smagsprøven". Siden opdaterer sig selv
  hvert 5. sekund. Venter man i overblikket, når kapitel 1 er skrevet, går
  man selv videre til `/sample`. Åbnes bogen fra biblioteket, når
  smagsprøven er klar, går den direkte til `/sample` (7. dec. 2026). `/outline` viser kun de
  gamle forslagskort; ellers sender den videre til overblikket. Fejler
  dispositionen, starter "Prøv igen" i overblikket den igen med det samme,
  uden en side imellem (18. dec. 2026). Brugeren
  vælger ikke mellem forslag længere; deres indflydelse er emnernes
  rækkefølge i opsætningen. Bøger fra før, der stadig venter på et valg
  (`choosing`), får de gamle forslagskort.
- **`/books/:id/review`** er trinnet `review` (designet "Læs og godkend"):
  "Gennemlæs din bog". Bogen kommer dertil, så snart alle kapitler er skrevet og
  har været gennem kodetjekket (`book_writings.status = written`). Kapitlerne
  står som en indholdsfortegnelse i én spalte i midten: nummer, titel og
  sidetal (ca. 250 ord pr. side), et godkendt kapitel med et flueben, og
  "Gennemlæs" åbner kapitlet på `/books/:id/review/:nr`. "Gennemlæs din bog" står i
  headerens midte med ?-guiden til højre, og øverst står, hvor mange kapitler
  der er godkendt. På kapitlet står "Kapitel 2 af 5" i headerens midte og
  samme ?-guide til højre. Headeren glider væk, når man ruller ned, og
  kommer igen, når man ruller op; en tynd linje helt øverst (tykkere på en
  computer) viser, hvor langt man er læst. "Godkend og næste" er slået fra (skærmlæser og tooltip: "Læs
  kapitlet til ende for at godkende"), til man har rullet til bunden af
  kapitlet; et kapitel, der er
  godkendt før på enheden, kan godkendes med det samme. Kapitlet har en fast bund med en tilbage-pil (kun ikon) og
  "Godkend og næste" på samme linje; kapitlet er godkendt, når der trykkes på
  knappen, ikke når det åbnes. Er teksten låst, eller er et ønske åbent, går
  knappen bare videre. Hvilke kapitler der er godkendt, gemmes i browseren på
  enheden; er teksten låst, står alle kapitler som godkendt, også på en anden
  enhed (#112). "Godkend bogen" er slået fra, til alle kapitler er godkendt, og
  låser teksten (`POST /books/:id/chapters/approve` sætter
  `locked_at` på alle kapitler), og bogen er klar (`ready`). Gennemlæsningen
  kommer efter købet; før det giver api'en kun kapitel 1 og afviser ønsker
  og godkendelse. Rejsen på
  storyflowet viser knappen "Gennemlæs bogen" ved gennemlæsningen. "Bed om en
  ændring" nederst på kapitlet åbner et felt, hvor brugeren fortæller eller
  skriver sit ønske til hele kapitlet (#17, `docs/BOOK_PIPELINE.md`). Gælder
  ønsket ét afsnit, markerer brugeren det: på en computer med blyanten i
  margenen ud for afsnittet (den kommer frem, når musen er over afsnittet), på
  mobil ved at trykke på afsnittet. Afsnittet fremhæves, og lige
  under det åbner "Hvad vil du gøre?" med "Bed om en ændring", "Det har jeg ikke
  sagt" og "Anmeld teksten" (`docs/BOOK_PIPELINE.md`, "Meldinger om teksten"). Teksten står i midten af siden for at give plads til blyanten.
  På mobil står vinket "Tryk på et afsnit …" under titlen, til man har
  markeret et afsnit én gang på enheden. "Bed om en ændring" nederst spørger
  "Et bestemt afsnit" eller "Hele kapitlet"; et afsnit ruller op til teksten,
  hvor afsnittene lyser svagt op, til man trykker på ét, og så åbner feltet til
  ønsket med det samme.
  Mens AI'en arbejder, spørger siden igen hvert 3. sekund. Et markeret
  afsnit får et lysskær hen over teksten (daisyUI's `skeleton-text`, teksten
  kan stadig læses) og "Vi skriver afsnittet om …" under sig; et ønske til
  hele kapitlet står øverst under titlen og nederst. Forslaget vises i teksten
  med de ændrede afsnit markeret og de nye ord fremhævet (ord-for-ord-forskel
  i klienten, `word-diff.ts` i `packages/shared`). Ved et markeret afsnit står "Behold
  ændringen" og "Fortryd" lige under det med kun de ord, der er skiftet ud
  ("Før: eg … 57"), ikke hele afsnittet; ellers nederst.
  Et kapitel har højst ét åbent ønske: indtil det er afgjort, ruller et klik
  på et andet afsnit til forslaget, og vinket ved musen siger "Behold eller
  fortryd ændringen først". Kapitellisten viser "Vi skriver om …" eller "Et
  forslag venter på dig" på kortet. "Godkend bogen" er slået fra, mens et
  ønske er åbent.
- **`/books/:id/sample`** er trinnet `sample` (designet "Smagsprøve og
  betaling" i Kundedashboard), så snart kapitel 1 er skrevet. Kun
  begyndelsen af kapitel 1 står på siden (`teaserText`, ca. 480 tegn), og
  teksten toner ud mod købet. Under det omslaget og en afspiller, der læser
  begyndelsen af kapitel 1 op (ca. 35 sekunder, `teaserText`, samme tekst som vises), med teksten
  ved siden af, hvor det ord, der siges, har en mint markering, der glider
  fra ord til ord. Tidslinjen er den samme som i afspilleren (`.sv-seek`),
  så man kan trække i den (7. dec. 2026). Lyden laves først, når en
  stemme vælges (`POST /books/:id/sample/voices/:voice`), og siden viser "Vi
  gør oplæsningen klar …" imens. Under teksten står købsboksen: "Få hele
  bogen" med prisen fra Stripe, stemmevalget og "Køb bogen".
  - **Stemmevalget** ("Hvem skal læse bogen op?") står i boksen: Ida, Mads og
    "Din stemme". Afspilleren spiller den valgte. Valget gemmes først ved
    købet: `POST /books/:id/voice/own` (egen stemme, kræver en prøve) eller
    `POST /books/:id/voice/text` med `{ voice: 'ida' | 'mads' }` (uden body
    bliver det Ida, `books.stock_voice`), og derefter `POST
    /books/:id/sample/checkout` til Stripe Checkout. Begge valg kan kun
    laves i trinnet `sample`.
  - **"Din stemme" uden en prøve** viser i boksen (efter `GET
    /books/:id/voice`): klippes prøven ud lige nu (`extracting`), venter
    boksen på den; ellers tilbuddet med tre punkter og fluebenet for samtykke
    2, som aldrig er sat på forhånd, og som ikke vises, hvis samtykket findes.
    "Gør min stemme klar" kalder `POST /books/:id/voice/consent`, der gemmer
    samtykket og klipper prøven ud, hvis der er mindst 30 sekunders lyd
    tilbage fra interviewet. Er der for lidt, skifter boksen til den guidede
    optagelse: ca. 150 ord fra bogens begyndelse, mindst 30 sekunder, gemt
    med `POST /books/:id/voice/sample` i bucket'en `voice-samples`. Indtil
    prøven er klar, kan der ikke købes med egen stemme, men brugeren kan
    altid skifte til Ida eller Mads.
  - **En gavemodtager** køber bogen her som alle andre: en indløst gave giver
    kredit, som trækkes fra prisen (docs/DOMAIN.md, "Gavemodtagere betaler
    med kredit"). Er bogen allerede betalt, viser boksen stemmevalget uden
    pris, og "Åbn bogen" gemmer valget, så bogen er klar.
  - Tilbage fra Stripe (`?paid=1`) går smagsprøven straks til overblikket
    (`/books/:id/story?paid=1`), og takken står oven på det som en dialog
    (web: `PaidDialog`, mobil: `PaidSheet`). Den venter på webhooken; trinene
    (betaling modtaget, kvittering, i gang med bogen) får først flueben, når
    bogen er betalt. Er den ikke betalt efter 30 sek., siger dialogen, at det
    tager længere end normalt, og viser vejen til biblioteket. Når bogen er
    betalt, lukker den selv efter 6 sek. (eller med "Følg med i skrivningen"),
    og overblikket bag den viser skrivningen. Dialogen kan altid lukkes, så
    ingen sidder fast i en ventetid. Resten af forløbet (skrivning,
    gennemlæsning, oplæsning) følges i overblikket (18. dec. 2026; takken som
    dialog 21. dec. 2026).
  - Et nej fra api'en (4xx, fx 404 for en bog fra en anden konto) prøves ikke
    igen (`refused` i `@storvify/api-client`), så siden viser det med det
    samme i stedet for at loade. Webhooken
    starter skrivningen af resten, og bogen går til `writing` og så `review`. Regler i `docs/DOMAIN.md` ("Smagsprøve og
    betaling"). Samtykketeksten er et udkast, som en jurist skal læse.
- **Trinnet `voicing`** følges på storyflowet (`/books/:id/story`), ligesom
  skrivningen. "Godkend bogen" lander her og erstatter kapitellisten i
  browserens historik, så tilbage ikke går til en godkendt liste (#112,
  27. nov. 2026). Efter godkendelsen læses hele bogen op (vores tur,
  `docs/BOOK_PIPELINE.md`, "Oplæsning"). Under "Bogen færdiggøres" i rejsen
  står en boks, hvor titlen følger stemmen ("Vi læser op med din
  stemme / Idas / Mads' stemme"), med en linje for, hvor mange kapitler der
  er læst op (`GET /books/:id/audio`, spurgt igen hvert 5. sekund, mens
  kapitler venter). "Læs bogen imens" går til gennemlæsningen. Er et kapitel
  fejlet, står der, at det tager længere end ventet. Kunne et afsnit ikke læses
  op, får kapitlet et kort i boksen med et forslag, som skaberen godkender,
  retter eller springer over i lyden, og biblioteket siger "Et afsnit venter
  på dig" (`docs/BOOK_PIPELINE.md`, "Oplæsning"). Når alle kapitler har
  lyd, er bogen klar. `/books/:id/voicing` findes kun for gamle links og
  sender videre til bogens trin.
- **`/books/:id/read`** er trinnet `ready` (designet "Bogen er klar", D15):
  omslaget, "Din bog er klar", titlen og "Læs bogen". Siden nås, når bogen er
  betalt og godkendt, og oplæsningen er færdig (en bog købt før lydbøgerne
  springer oplæsningen over). Afspilleren, "Giv bogen som gave" og "Del videre med familien" fra
  designet kommer med oplæsningen af hele bogen og gaverne.
- **`/books/:id/read/:side`** er læseren (#65): en færdig bog side for side.
  Siderne deles med `readerPages` i `@storvify/shared`, så hvert kapitel har
  lige så mange sider som sit sidetal, og et afsnit deles aldrig. "Læs" på
  bogsiden åbner, hvor man slap (husket på enheden), eller det kapitel, der
  spiller. Kapitler uden lyd åbner på deres første side. Gennemlæsningen
  bruges ikke til færdige bøger. Et bladr erstatter adressen, så tilbage ikke
  går side for side, og "Til biblioteket" står øverst som på bogsiden.
- **`/books/:id/answers`** er gennemgangen af svarene (designet "Gennemgå
  dine svar", I6): et kort pr. emne med "Fortalt med din stemme · 1.240 ord",
  de første linjer af teksten og "Se og ret". Storyflowet linker til den med
  "Se og ret dine svar", når der er svar, men kun under interviewet. Efter
  interviewet holder overblikket sig til bogen: i venstre kolonne står
  omslaget (`BookCover`) uden procent og uden link til svarene, og knappen
  videre står kun én gang (ikke også ved trinnet i rejsen; 26. nov. 2026). Har alle emner et svar, viser boksen
  "Fortæl mere" i højre kolonne et link til runde 2 (`?more=1`). På mobil er
  der ingen tidslinje: en ring foran titlen viser, hvor meget af emnet der er
  fortalt, og under titlen står ordene til venstre og stregerne ude ved pilen, hele kortet er
  knappen, og emner, der ikke er begyndt, er hvide kasser med "Ikke fortalt
  endnu" under titlen. Emner, der ikke er begyndt, har en tom
  ring. På mobil står procenten af en fuld bog ved titlen i toppen, og et tryk
  åbner bogens kort i et ark; kortet står først under emnerne, når der er nok
  til en bog. På tablet står kortet under emnerne. Bogens tal (procent af en
  fuld bog, om der er nok, emner, spørgsmål, ord og minutter) beregnes ét
  sted, `apps/app/src/lib/book-progress.ts`, og deles med kortet i "Overblik".
  Begge sider viser det samme lyse kort (`components/book/book-progress.tsx`)
  med procenten og mærket "Nok til en bog". Kun "Dine svar" viser detaljerne
  under bjælken (emner, spørgsmål, ord og minutter, mindst 1 min, når der er
  indtalt noget) og "Saml min bog", både i højre kolonne og i arket på mobil.
  Første gang siden åbnes, mens svarene kan rettes, forklarer et ark (kort,
  nye spørgsmål og bogens bjælke); ?-knappen i toppen åbner
  det igen. På mobil står forklaringen kun i arket, ikke under titlen.
  `/books/:id/answers/:emne` (I7) viser emnets svar med ét felt pr. svar og
  "Gem ændringer" (`PATCH /books/:id/interview/answers/:svarId`), som kun står
  i bunden, når noget er rettet. Fra tablet (`md`) står kortet "Tilføj mere om
  emnet" øverst som en opgave: under titlen og over teksten, i én kolonne i
  læsebredde. Har emnet hovedspørgsmål uden svar eller opfølgende spørgsmål,
  hedder det "Nye spørgsmål til dig". Hovedspørgsmålene uden svar står først
  med mærket "Spørgsmål 2" osv., derefter de opfølgende, to ad gangen, et
  uddybende og et i en ny retning; "Andre spørgsmål" bladrer til de næste to. Et tryk på et spørgsmål åbner
  interviewet på netop det spørgsmål. Uden spørgsmål er det én knap, "Fortæl
  mere". Med mus står "Fortæl mere" og "Skriv" ved hvert spørgsmål i teksten,
  når musen er over det; uden mus står de altid fremme under svarene. På mobil
  står emnets fremskridt og det næste spørgsmål øverst i én boks, der er foldet
  sammen: stregerne for emnets tre spørgsmål, "Spørgsmål 1 af 3 besvaret" og
  det næste spørgsmål på én linje. Foldet ud viser den emnets første
  hovedspørgsmål uden svar, og når de er besvaret, det første ubesvarede
  opfølgende spørgsmål (skiftevis uddybende og ny retning) med sit mærke, "Svar
  med stemmen", "Skriv" og en knap, der bytter til det næste i køen. Har
  emnet sine tre svar, hedder det "Et spørgsmål mere, hvis du har lyst". Begge knapper
  fører til interviewet på netop det spørgsmål (`?topic=…&question=<id>` for
  et opfølgende, `?topic=…&main=<nummer>` for et hovedspørgsmål, og
  `&write=1` åbner med tekstfeltet), for nye spørgsmål besvares dér; siden her er
  til at rette og tilføje til det, der allerede er fortalt.
  Teksten er samlet under spørgsmålene: hvert af emnets hovedspørgsmål, også
  dem uden svar, og hvert opfølgende spørgsmål med sine afsnit. Et tryk åbner optagelsen i sidens bund, hvor
  "Gem ændringer" ellers står: spørgsmålet, mikrofonen og "Skriv
  i stedet" (`components/book/tell-more.tsx`). Man bliver på siden og sendes
  ikke tilbage til interviewet. Svaret gemmes med spørgsmålet (`followUpId`
  for et opfølgende, `questionIndex` for et hovedspørgsmål) og står derefter
  i teksten. Midt i en optagelse kan spørgsmålet ikke
  skiftes. Ligger der en ikke-gemt optagelse til emnet på enheden, åbner
  trykket i stedet interviewet, hvor den hentes ind. Et
  afsnit, der er svar på en opfølgning, har spørgsmålet stående over sig. Svarene kan kun
  rettes, mens bogen er i interviewet; derefter vises de uden felter, fordi
  fakta bygger på dem. Et lydsvar, der stadig skrives ned, står som "Skrives
  ned …", og siden spørger igen hvert 5. sekund.
- **Ventetid og bund** (`components/flow.tsx`). Fakta og disposition deler
  ramme (`FlowPage`) og bund (`FlowFooter`). Al ventetid står i overblikket:
  scenen (`BookScene`), hvor kort glider ind i en bog og skalerer med skærmen
  (cqw), står i kortets sted, mens vi læser svarene, lægger kapitlerne og
  skriver bogen. Mens fakta læses, viser trinnet Fakta en linje med tre trin
  (`WaitingProgress`), og mens kapitlerne lægges, og kapitel 1 skrives,
  viser trinnet Smagsprøve en linje med to trin. Under linjen står, hvor
  lang tid der cirka er tilbage. Ét AI-kald kan ikke måles undervejs, så
  linjen er et skøn: den følger den typiske varighed fra `startedAt` (fakta
  9 sek. pr. side, altså 90 sek. for 10 sider og 180 for Livshistoriens 20,
  målt 30. nov. 2026; kapitler og kapitel 1 150 sek. fra forslagene, målt 26. nov. 2026;
  dispositionens `startedAt` er også sat, mens kapitel 1 skrives), standser ved ca. 90 % og når først mål, når
  siden selv skifter. Skrivningen måles derimod rigtigt: storyflowet viser
  "Vi skriver kapitel 3 af 6" under trinnet "Bogen bliver til" og henter
  bogen igen hvert 5. sekund. Imens står scenen i kortets sted med
  kapitlernes titler fra den valgte disposition som kort (før det emnerne), og en bue løber rundt om trinnets pulserende prik, så man kan se, at der arbejdes. Der står ingen boks med trin i venstre kolonne; kun hvis dispositionen fejler, står en boks med "Prøv igen". Bunden er ens: på mobil knappen i fuld bredde
  med noten under, på desktop noten i midten og knappen til højre.
  Interviewets og mindernes bund er optagepanelet og følger ikke den.
  Tilbage-linket står fast øverst i en bjælke med sidens baggrund
  (`FlowBackBar`) på fakta, disposition og storyflowet, så man kan komme ud
  fra bunden af en lang side.
- **Bogkortet** viser efter interviewet bogens trin under titlen ("Fakta",
  "Disposition", "Bogen bliver til") i stedet for sidste samtale. Fra kortets
  ⋯-menu kan skaberen omdøbe bogen (`PATCH /books/:id`) i en dialog som
  slet-dialogen. Titlen er skabelonens navn, indtil den omdøbes.
- **`/books/:id`** er indgangen til en bog. Den sender til siden for bogens
  aktuelle trin (`apps/app/src/lib/stages.ts`). Biblioteket, opsætningen,
  storyflowet og interviewet sender dertil, når man står det forkerte sted.
  Kender appen ikke trinnet, beder den om en opdatering.
- **Storyflowet** (`/books/:id/story`, designet "Din historie", vist som "Overblik") viser
  bogens titel med bogtypen som overlinje, hvor mange emner der er fortalt,
  antal svar og emnelisten fra skabelonen (`GET /books/:id/story`). Under
  interviewet står det næste emne (det første uden svar) i kortet og er
  markeret "Næste" i listen. Et fortalt emne viser tre små streger for, hvor
  meget der er fortalt (se "Stregerne" herunder). Hvert emne i listen er et link, der åbner
  interviewet på det emne (`?topic=`), så brugeren selv kan vælge, hvor
  vedkommende begynder. Bagefter fortsætter interviewet med næste emne uden
  svar. Har alle emner et svar, men er bogen under mærket, hedder knappen
  "Fortæl mere" og åbner runde 2 (`?more=1`), og kortet viser "Fortæl lidt
  mere, så er der nok til bogen". Over mærket er der ingen knap til at
  fortælle mere; man kan stadig åbne et emne i listen (fjernet 26. nov. 2026).
  Bogens rejse tegnes fra `book.flow`, men samlet til de
  trin, brugeren oplever (besluttet 23. nov. 2026): Opsætning, Interview
  (eller Dine minder), Fakta, Smagsprøve (`outline` og `sample`; mens vi
  skriver, arbejder trinnet uden knap, og på brugerens tur: læs begyndelsen,
  hør stemmen, køb; samlet 26. nov. 2026), Gennemlæsning (`writing` og `review`: vi skriver
  resten, så læser og godkender brugeren bogen) og Bogen færdiggøres
  (`voicing`: hele bogen læses op). De to sidste er låst med en hængelås,
  indtil bogen er købt, og stemmen er valgt (delt i to 21. dec. 2026).
  Teksterne i deres bokse er så korte, at de står på én linje på mobil. Det aktuelle trin står i et
  kort med mærket "Nu", færdige trin er dæmpede, og "Næste: …" står fast
  nederst på mobil og tablet og i kortet på desktop (7. dec. 2026). Indtil
  interviewet bygges, er alle emner `todo`. En bog åbnes altid det rigtige
  sted: opsætningen, hvis den ikke er færdig, ellers storyflowet.

- **Mini-guiden** åbner oven på interviewet, første gang man skal fortælle med
  stemmen (bogen har endnu ingen svar). Den er en modal i tre trin (fortæl
  bare løs, gør dig klar, tag den tid du har brug for): i midten på desktop, som et ark fra
  bunden på mobil. Trinnet står i URL'en (`?guide=1-3`), så den holder ved en
  genindlæsning. "Spring over", "Til første spørgsmål" og luk lukker den og
  gemmer i `localStorage`, at den er set, så den ikke åbner af sig selv igen på
  den enhed. Hjælpeknappen (?) øverst til højre i interviewet åbner den igen.
- **Interviewet** er i fuld skærm uden header ligesom opsætningen: ét emne ad
  gangen, spørgsmålet stort, en stor optageknap fast nederst og "Skriv i
  stedet" som andet valg. "Gem og luk" går tilbage til storyflowet. Lyden
  bliver i browseren, til brugeren trykker "Gem svar", så "Optag igen" sender
  intet. "Gem svar" gemmer lyden eller teksten og går videre til næste emne.
  "Skriv" ved mikrofonen skifter bunden til et tekstfelt på samme plads og i
  indspillerens farver, med spørgsmålet og ledetrådene over feltet. "Gem"
  gemmer teksten under emnet, og man bliver på spørgsmålet; "Gem svar og
  fortsæt" gemmer og går videre, som efter et lydsvar. "Tal i stedet" går
  tilbage til mikrofonen, og teksten bliver liggende som kladde.
  "Skift emne" ved siden af "Et andet spørgsmål" åbner et ark med bogens
  emner som listen på "Din historie": mærket (flueben, når emnets tre
  spørgsmål er besvaret, ellers en prik for i gang), stregerne for et fortalt
  emne og "Her er du" ved det, man er på. Et tryk går til emnet uden at gemme
  noget, frem eller tilbage, og emnet, man forlader, bliver i bogen. Efter et
  gemt svar går interviewet stadig selv videre til næste emne uden svar (i
  runde 2 det næste i bogens rækkefølge).
  Under optagelsen viser bunden, på samme cremefarvede baggrund, tid,
  stopknap og en bølge i bordeaux og koral, der følger stemmen (Web Audio `AnalyserNode` på samme mikrofon).
  Et svar er højst 10 minutter. Taler man længere, gemmes hvert 5. minut som et
  svar til samme spørgsmål i baggrunden, og optagelsen fortsætter uden stop i
  en ny del (også i "Fortæl mere" og "Fortæl frit"). Skærmen holdes tændt, mens
  der optages (Wake Lock), så mikrofonen ikke stopper, når telefonen låser.
  Optagekortet (`RecordingCard`) har pause og færdig under optagelsen og
  fortsæt og start forfra på pause (#123). "Start forfra" spørger altid
  først, så et fejltryk ikke sletter optagelsen. Overskriften er emnets næste hovedspørgsmål uden svar
  (`questions` i skabelonen; i kataloget tre, der stilles i rækkefølge), og et
  emne er klaret, når det har ét svar med indhold. En tavs optagelse (tom tekst) eller et afsnit, brugeren
  har slettet, tæller ikke. Bøger fra før hovedspørgsmålene (skabelonversion 1) viser "Fortæl
  om <emne>". Under spørgsmålet står 2-3 ledetråde (`prompts` i
  `packages/prompts/src/templates`) bag knappen "Går du i stå?", der folder dem
  ud på siden, også under optagelsen. De er hjælp og ikke en tjekliste, så man
  selv bestemmer retningen. Knappen er lukket ved hvert nyt spørgsmål, fordi
  nogle læste ledetrådene i stedet for spørgsmålet (ændret 31. dec. 2026).
  Stikordene til et åbent emne ("Du kan f.eks. fortælle om") står stadig
  fremme. Ledetrådene hører til den formulering af spørgsmålet, der står, og skifter med den.
  "Et andet spørgsmål" skifter spørgsmålet med det samme, uden et ark, og
  man bliver på samme trin, så stregerne ikke rykker. Ved et hovedspørgsmål
  uden svar går knappen gennem dets formuleringer (et valg gemmes med
  `POST /books/:id/topics/:emne/question` med `optionKey` og `question`, dets
  nummer) og så de tre sekundære spørgsmål fra spørgsmålsbanken, og forfra
  efter det sidste. Et sekundært spørgsmål har sine egne ledetråde fra banken
  (faste, når det ingen har), og et svar på det tæller som svar på hovedspørgsmålet (docs/BOOK_PIPELINE.md, "Primære og
  sekundære spørgsmål"). Ved et opfølgende spørgsmål går knappen gennem de
  andre åbne. Stregerne over spørgsmålet følger hovedspørgsmålene: en streg
  er fyldt, når dens hovedspørgsmål har svar, det trin, man er på, er halvt
  tonet, og teksten ved siden af siger trinnet ("2 af 3"). Har emnet allerede
  svar, står en bjælke over optageknappen med stregerne og hvor meget der er
  fortalt. Et tryk løfter det fortalte op i et ark fra bunden. Arket viser
  emnet øverst og så tråden med de besvarede spørgsmål og deres svar. Nederst
  står "Ikke fortalt endnu": emnets hovedspørgsmål uden svar, og når de er
  besvaret, de opfølgende. Et tryk gør spørgsmålet til overskriften i
  interviewet og lukker arket. Arket har intet tekstfelt; at skrive sker i
  bunden (se "Skriv" ovenfor). "Fortæl mere" ved et
  tidligere spørgsmål gør det til det, man svarer på, i arket og som
  overskrift, så både mikrofonen og teksten hører til det; det tæller ikke
  som et nyt spørgsmål. Med mus kan et svar kopieres
  og slettes, når musen er over det, som i "Dine svar"; rettelser sker i
  "Dine svar", som arket linker til. Et emne uden svar viser ingen bjælke.

  **Tre spørgsmål pr. emne.** Et emne har tre trin (`TOPIC_QUESTIONS`,
  `answeredQuestions` og `mainQuestionOf` i
  `packages/shared/src/follow-ups.ts`). I kataloget er de emnets tre
  hovedspørgsmål, der stilles i rækkefølge, og opfølgende spørgsmål tæller
  ikke med. Har emnet færre hovedspørgsmål (ingen i bogtyper uden katalog, ét
  i et åbent emne og i brugerens egen periode), fylder opfølgende spørgsmål
  resten, som før. Et svar gemmes med hovedspørgsmålets
  nummer (`interview_messages.question_index`, 0 er det første); et svar uden
  nummer er fra før og hører til det første. Efter et gemt svar, med stemmen
  eller skrevet i arket, står næste hovedspørgsmål uden svar med det samme.
  Har emnet ikke flere, venter man på næste spørgsmål ("Godt fortalt. Vi
  finder dit næste spørgsmål …"), mens emnets spørgsmål hentes igen hvert
  tredje sekund. Er der et åbent opfølgende spørgsmål i forvejen,
  kommer det med det samme. Kommer der ikke noget inden for 90 sekunder,
  står emnets eget spørgsmål igen med en note, og man kan fortælle mere eller
  gå til næste emne. Først når de tre spørgsmål er besvaret, går et gemt svar
  videre til næste emne. "Næste emne" i bunden går altid videre. Hvert
  spørgsmål tæller én gang, uanset hvor mange svar det har. De opfølgende
  spørgsmål stilles skiftevis: først en uddybning, og et nyt spor, når en
  uddybning er besvaret, så emnet får både dybde og bredde. Mangler den ene
  slags, bruges den anden (`followUpQueue`, samme kø i interviewet og i
  "Dine svar"). Et opfølgende spørgsmål hører til emnet, ikke til ét bestemt
  tidligere spørgsmål: det er lavet ud fra alle emnets svar.

  **Stregerne.** Tre små streger, én pr. spørgsmål, fyldes, når spørgsmålet er
  besvaret. De står over spørgsmålet i interviewet med samme tal kort
  ("2 af 3"), så de ikke blandes med emnetælleren i topbjælken ("Emne 2 af
  6"). Her er stregen for det spørgsmål, man er på, halvt tonet, til det er
  besvaret. Efter tallet står, hvad spørgsmålet er: "Uddyb dit svar" eller
  "Noget nyt om emnet" ved et opfølgende spørgsmål, og "Ekstra spørgsmål",
  når emnets tre er besvaret. På en smal telefon står de korte navne
  ("Uddyb", "Nyt spor", "Ekstra"), så linjen ikke brydes. De står også i
  bjælken over optageknappen, ved fortalte emner i overblikket og på kortene i
  "Dine svar", så de altid siger det samme (`TopicBar` i
  `components/book/topic-progress.tsx`). I overblikket får et emne først
  flueben, når alle tre spørgsmål er besvaret; med færre har det en ring med
  en prik (i gang), og det næste emne har en tom ring.
  De afløste ringen. Bjælken over
  optageknappen viser stadig minutterne mod emnets vejledende mål
  (`topicEnoughMinutes`), og det er minutterne, der afgør, om der er nok til
  bogen.

  **Runde 2 ("Fortæl mere").** Når et emne har svar, laver AI'en op til tre
  opfølgende spørgsmål til det, og emnets hovedspørgsmål tæller som stillet,
  så de ikke gentages: to, der uddyber noget, der er fortalt, og ét
  i en ny retning (`docs/BOOK_PIPELINE.md`, "Svarene"). Åbnes et emne, hvor
  hovedspørgsmålene er besvaret, står en opfølgning som overskrift, med
  "Uddyb dit svar" eller "Noget nyt om emnet" over og de ledetråde, AI'en
  skrev med spørgsmålet (faste for slagsen, når det er fra før de fik dem). "Et
  andet spørgsmål" skifter til den næste åbne opfølgning; intet gemmes.
  Et opfølgende spørgsmål kan meldes med et diskret "Passer ikke?" ud for
  badget over spørgsmålet (M9). Et lille ark
  spørger om grunden ("Det er ikke sket", "Det kan jeg ikke huske", "Det er
  for personligt" eller "Andet" med frivillig tekst), og spørgsmålet
  forsvinder med det samme (`POST
  /books/:id/interview/follow-ups/:followUpId/report`, status `dismissed`).
  Er der ikke flere åbne spørgsmål til emnet, skriver workeren nye, og det
  meldte står blandt de stillede, så det ikke kommer igen. Et svar på en opfølgning gemmes med
  spørgsmålet (`followUpId`). `?more=1` starter på det emne med mindst fortalt,
  der har et spørgsmål klar (`followUpOrder`), og går derfra videre i bogens
  rækkefølge. "Næste emne" går videre uden at
  gemme. Slutskærmen har "Fortæl mere" som hovedknap, når bogen er under
  mærket, og som tredje valg over det. Når bogen når mærket midt i runden,
  vises slutskærmen én gang. Er spørgsmålene ikke klar, vises
  hovedspørgsmålet, så intet venter på AI'en.

### Hvornår bogen oprettes

Bogen oprettes først, når hele opsætningen er klaret: ved "Begynd din
historie" på emnetrinnet, eller ved bogtypen, når den ikke har et emnetrin
(Eftermæle og Fortæl frit). Indtil da findes bogen ikke, og biblioteket viser
den ikke, så "Ny bog" efterlader aldrig en halv bog. Den valgte bogtype står i
adressen (`/books/create/topics?type=life-story`), og emnekataloget hentes
uden en bog (`GET /books/templates/:type/topics`). En opsætning, man forlader,
kan ikke genoptages; man starter forfra. `POST /books` får bogtypen og emnerne
på én gang og gemmer begge trin som klaret (besluttet 14. nov. 2026).

Bøger, som en ældre app oprettede efter bogtypen, står stadig på emnetrinnet
og gør opsætningen færdig på `/books/:id/setup/:step`, som overblikkets
"Fortsæt hvor du slap" åbner. `POST /books` uden emner virker derfor stadig.

Bogtypen vælges i en liste (`BookTemplateIdSchema` i `@storvify/shared`),
delt efter metode (`storyMethod`): "Vi stiller spørgsmålene" og "Du fortæller,
når du vil". Den valgte types tre punkter ("Sådan bliver bogen") står i en
boks ved siden af på desktop og folder sig ud under valget på mobil.
De tre første er guidede (interview med faste emner), den fjerde er fri:

- `one-chapter` (standard): "Ét kapitel af livet". Én periode af livet
  fortalt i dybden, det der passer til grundproduktet på 10 sider. Fra
  skabelonversion 3 vælger man perioden og ikke emner (se **Perioden** under
  Emnerne). Bøger fra version 2 har stadig emner fra hele livet.
- `life-story`: hele livet. Bliver først godt med flere sider.
- `legacy`: det, man vil give videre, skrevet til dem, man fortæller til.
  Fra skabelonversion 2 (27. nov. 2026) fem faste kapitler med tre
  hovedspørgsmål hver, ligesom Ét kapitel: Til dig, der læser (hvem bogen er
  til, og hvorfor nu), Det, der har formet mig, Det, livet har lært mig,
  Familiens historier og Mine ønsker for dig. Hvert spørgsmål beder om en
  episode, fordi skriverammen kræver, at værdier og råd står i noget, der er
  sket. Version 1 havde kun emnernes titler ("Fortæl om værdier"), så næsten
  alt blev fortalt på de opfølgende spørgsmål; dens bøger beholder den.
- `free`: "Fortæl frit". Ingen emner. Man indtaler minder, når man vil, og
  AI'en finder emnerne bagefter. Se **Fortæl frit** nedenfor.

Alle fire handler om brugeren selv, så navn og fødselsdag fra `/welcome` er
hovedpersonens. Hver har en skabelon i `@storvify/prompts`. De guidede har en
emneliste, som interviewet skal dække; `free` har en tom. Emnelisterne er et første bud. Titlen er
skabelonens navn på brugerens sprog, og bogens sprog er `profiles.locale`.

**Senere:** kærlighedshistorie (to fortællere), mindebog (man fortæller om en
anden, ofte flere sammen) og godnathistorie (fiktion med sin egen pipeline).
Deres spørgsmål er taget ud af banken og ligger i Notion, og admin viser deres
kategorier som "kommer senere" (`LATER_QUESTION_CATEGORIES`). `childhood`,
`love-story` og `working-life` er udgået, og bøger med dem er flyttet til
`one-chapter` (migration 0009).

Bogtypen kan ikke skiftes, når opsætningen er færdig.

### Emnerne (trin 2)

**Perioden.** "Ét kapitel af livet" fra skabelonversion 3 (`period` i
skabelonen, besluttet 27. nov. 2026). Emnetrinnet spørger "Hvilken periode
vil du fortælle om?", og man vælger én (`PeriodPicker`, hver periode med et
ikon og kun titlen, ingen eksempelspørgsmål): Da du var barn, Da
du var teenager, Da du fandt kærligheden, Dit arbejdsliv eller Da du blev
forælder (kun fra 30 år, som i kataloget). Perioderne genbruger katalogets
emner og deres tre hovedspørgsmål. Det sidste valg er "Din egen periode":
man giver den et navn ("Årene i Grønland"), og spørgsmålet bliver "Fortæl om
Årene i Grønland". Bogen får altid fem kapitler i samme rækkefølge: perioden
og fire faste om den tid (Hverdagen i den tid, Menneskene i den tid, En dag,
du aldrig glemmer, og Det, du ved i dag), hver med tre hovedspørgsmål. De
faste kapitler hedder noget om den valgte periode (`period.titles` i
skabelonen, 27. nov. 2026): fx Hverdagen som barn, Menneskene i din barndom,
En dag fra din barndom og Det, barndommen lærte dig. Titlerne kommer fra
`bookTopics`, så de står ens i interviewet, "Dine svar" og den skrevne bog.
Brugerens egen periode beholder titlerne ovenfor, for et navn, brugeren selv
har skrevet, kan ikke bøjes. Spørgsmålene i kapitlerne er de samme for alle
perioder ("… i den tid"). Ved siden af valget står bogens indhold med de fem
kapitler (kun på desktop); kapitlerne skifter titel, mens man vælger
(`fixed[].periods` i kataloget).
Api'en lægger de faste kapitler efter perioden, så appen sender kun perioden
(og navnet). Perioden kan ikke ændres, når bogen er oprettet: kapitlerne
bygger på den, så der er ingen "Ret emner" og ingen "Spring emnet over".
De faste kapitler har egne nøgler (`period-…`), så bankens reservespørgsmål
til kataloget ikke trækker bogen ud af perioden.

**Din egen periode** har kun ét hovedspørgsmål, og man fortæller frit.
Opfølgende spørgsmål kommer først, når der er fortalt 5 minutter under den
(`OWN_PERIOD_MINUTES`, workeren venter med at skrive dem). Indtil da står
emnets spørgsmål med en linje om, hvor mange minutter der er fortalt, og
interviewet venter ikke på et spørgsmål. Derefter fylder de opfølgende
spørgsmål emnets tre trin som i bogtyper uden katalog.

**Åbne emner.** "Livshistorie" fra skabelonversion 3 (besluttet 30. nov.
2026 efter de første brugertests: de faste spørgsmål var for detaljerede, og
fortælleren ville selv bestemme, hvor historien begynder). Emnerne er de samme
som i kataloget, men hvert emne har ét åbent hovedspørgsmål ("Fortæl om din
barndom") og en liste med 6-9 idéer til, hvad man kan fortælle om (stikord
på højst fire ord, 30. nov. 2026), i stedet
for tre faste spørgsmål (`openTopicCatalog` i
`packages/prompts/src/templates/topics-open.ts`). Idéerne står i boksen under
spørgsmålet med overskriften "Til inspiration" som mærkater (runde, uden
kant), uden undertekst.
De er kun til at læse: man kan ikke trykke på dem, for man fortæller med
stemmen (besluttet 30. nov. 2026; et tryk, der fremhævede idéen, blev
fjernet igen samme dag). På mobil står der højst fem ad gangen, og "Vis
andre" nederst til højre i boksen skifter til de næste (besluttet 30. nov.
2026: alle 6-9 skubbede resten af siden ned). I skrivevisningen på mobil står
de alle over feltet, uden knappen. Man fortæller frit som i brugerens egen periode: de opfølgende
spørgsmål kommer først, når der er fortalt 5 minutter under emnet
(`OPEN_TOPIC_MINUTES`, `followUpMinutes` på emnet i skabelonen), og de fylder
emnets to sidste trin. Indtil da står det åbne spørgsmål med linjen om, hvor
mange minutter der er fortalt. "Et andet spørgsmål" skifter til et af bankens
sekundære spørgsmål til emnets første hovedspørgsmål, så den, der hellere vil
have et konkret spørgsmål, kan få det; et svar på det tæller som svar på det
åbne. Bøger fra version 2 beholder de tre faste spørgsmål, og "Ét kapitel af
livet" er ikke ændret.

**Brede emner (underemner).** "Livshistorie" fra skabelonversion 4
(besluttet 30. nov. 2026: ét åbent spørgsmål med 6-9 idéer var for meget at
stå over for på emnets første trin). Det er den hjælpende måde. Emnerne er de
samme, men hvert emne har tre trin, og hvert trin har tre dele
(`broadTopicCatalog` i `packages/prompts/src/templates/topics-broad.ts`):

- et underemne, trinnets korte navn ("Dine allerførste år"), der står over
  spørgsmålet ("1 af 3 · Dine allerførste år", `mainQuestions[].subtopic`),
- et spørgsmål ("Hvad husker du fra dine allerførste år?"), der er
  overskriften og det, AI'en ser over svaret,
- tre korte hjælpespørgsmål ("Hvad er dit første minde?", "Hvor boede I?",
  "Hvordan var dine forældre?"), der ligger bag knappen "Går du i stå?".

Under "Da du var barn" er de tre trin "Dine allerførste år", "Da du begyndte
i skole" og "Dine sidste år som barn". Indtil 30. nov. 2026 var overskriften
selve underemnet ("Fortæl om dine allerførste år"); nu er den et spørgsmål,
og underemnet står som navn over den. Hjælpen er spørgsmål; stikord hører
til de åbne emner ("Fortæl frit"), der har ét trin, man fortæller frit til,
indtil der er fortalt nok til at gå i dybden. De tre trin dækker hver sin
del af emnet, så det ikke føles som det samme tre gange. Der er ingen
grænse på 5 minutter: trinene kommer i rækkefølge, og AI'ens uddybende
spørgsmål kommer bagefter som i kataloget med tre faste spørgsmål.
Databasen er ikke ændret: underemne og spørgsmål står i kataloget, og et
svar peger på trinnets nummer (`question_index`), som før.

I koden og api'en er et underemne stadig et hovedspørgsmål
(`mainQuestions`, `interview_messages.question_index`): det er samme motor
som katalogets tre faste hovedspørgsmål, bare med ét bredt spørgsmål på hver
plads. Underemnerne har hverken flere formuleringer eller bankens
reservespørgsmål, så "Et andet spørgsmål" står ikke ved et underemne
(besluttet 30. nov. 2026: banken er skrevet til katalogets faste
hovedspørgsmål, og et konkret spørgsmål som "Havde du et kæledyr?" passer
ikke ind under et bredt underemne). Api'en sender ingen `reserves` for en
bog med begge kataloger (`template.open`). "Et andet spørgsmål" findes
stadig ved de opfølgende spørgsmål og i "Ét kapitel af livet". Bøger fra
version 3 beholder de åbne emner.

**To måder at fortælle på.** En "Livshistorie" fra version 4 har begge
kataloger (`chapters` er de brede emner, `open` de åbne, samme nøgler) og kan
skifte mellem dem i interviewet (besluttet 30. nov. 2026). Måden hedder
`TopicShape` (`broad` eller `open`) og er hverken en bogtype eller en metode;
"Fortæl frit" er navnet på bogtypen `free` og bruges ikke om den åbne måde.
Nye bøger er brede. Reglen:

- Et skift gælder de emner, der ikke har svar. Et emne med svar beholder den
  måde, det blev fortalt på. Et svar er gemt med emnet og spørgsmålets nummer
  (`question_index`), ikke med selve spørgsmålet, så et skift midt i et emne
  ville give gamle svar en forkert overskrift i "Dine svar", lade AI'en læse
  dem under et andet spørgsmål og lade emnets streger gå baglæns.
- Man kan skifte frem og tilbage, så længe bogen er i interviewet.
- Kravet til indhold er det samme på begge måder (`enoughForBook`: hvert emne
  har et svar, og 70 % af bogens minutter er fortalt).

Måden gemmes sammen med bogens emner i emnetrinnets svar
(`book_setup_steps.answers`, `StoredTopicShapes` i
`packages/shared/src/setup.ts`): `shape` er bogens måde, og `topicShapes` er
de emner, der havde svar ved et skift, med den måde, de er låst til
(`switchTopicShape`). Klienten sender dem aldrig. `bookTopics` henter hvert
emne fra det katalog, emnet fortælles efter (`topicShape`), så api'en og
workeren får de rigtige spørgsmål, idéer og minutgrænse alle steder uden at
kende til måden. "Ret emner" beholder den.

I interviewet står en knap først i rækken under idéerne, dér hvor "Et andet
spørgsmål" stod: "Fortæl mere frit" i et bredt emne og "Få mere hjælp" i et
åbent. Den åbner et ark (`ShapeSheet`), der siger, hvad skiftet gælder, og
nævner emnet ved navn, hvis det har svar og derfor fortsætter som nu. Øverst
i arket står den nye mådes illustration som et billedkort
(`public/interview/`, `SHAPE_IMAGES`; den åbne måde har `freespeak.png`, den
brede har ingen endnu og står uden billede). Billedet fylder kortet helt ud
og ånder roligt (`.sv-breathe`, stopper ved reduceret bevægelse). Knappen
nederst hedder det samme som den, der åbnede arket ("Fortæl mere frit"
eller "Få mere hjælp"), og ved siden af står "Ikke nu".
Knappen vises kun ved et underemne (ikke ved et opfølgende spørgsmål), og
kun når emnet følger bogens måde (`topic.shape === story.shape`); et emne,
der er låst til den anden måde, har allerede den, knappen ville skifte til. Api'en: `PUT /books/:id/topics/shape`
(`setTopicShape`), der afvises uden for interviewet og for bøger uden begge
kataloger. `story.shape` er null, når måden ikke kan skiftes. Der er ikke et
valg i opsætningen.

?-knappen øverst i interviewet forklarer den måde, emnet fortælles på
(`TellingGuide`, et `HelpSheet`), og skifter med måden: "Sådan fortæller du
frit" i et åbent emne og i brugerens egen periode (fortæl, så længe du vil;
spørgsmål efter 5 minutter) og "Sådan får du hjælp" i et bredt emne (tre
underemner, spørgsmål til inspiration, uddybende spørgsmål bagefter). Kan
bogen skifte måde, forklarer sidste punkt knappen, der gør det. Den lange
forklaring, der stod under et åbent spørgsmål, står i hjælpearket (30. nov.
2026).

Et emne, man fortæller frit til, viser ikke tre trin over spørgsmålet
(besluttet 30. nov. 2026: dér er der ét spørgsmål, og det, der tæller, er
minutterne). I stedet for stregerne og "1 af 3" står en længere bjælke
(`MinutesBar` i `topic-progress.tsx`), der fyldes med de fortalte minutter
op til grænsen, og teksten "5 min tilbage". Den tæller optagelsen, der er i
gang, med, så den løber, mens man fortæller. Er grænsen nået, står der "5
min fortalt". Ved AI'ens opfølgende spørgsmål står kun mærket ("Uddyb"),
uden streger. Det er kun visningen over spørgsmålet: emnet har stadig tre
trin i motoren, i "Skift emne" og i "Dine svar". I emner uden en
måde (kataloget med tre faste hovedspørgsmål) åbner ?-knappen stadig
mini-guiden.

Ikke bygget: at skifte et emne, der har svar. Det kræver, at hvert svar
husker sit eget spørgsmål. Bøger fra version 3 har kun de åbne emner og kan
ikke skifte.

"Ét kapitel af livet" (version 2) og "Livshistorie" har et emnekatalog
(`choice` i skabelonen), og opsætningen spørger "Hvordan vil du lave
bogen?":

- **Hjælp mig på vej** (`suggested`): api'en vælger skabelonens forslag, der
  passer til brugerens livsfase (`suggestedTopics`). Fx får man under 30 år
  ikke "At blive forælder". Emnerne står som "Bogens indhold": nummererede
  kapitler med hovedspørgsmålet, og på desktop "Sådan foregår det" ved siden af.
- **Jeg vælger selv** (`custom`): kataloget med flueben, hvert emne med sit
  hovedspørgsmål, samlet under livsfasen (`group` i kataloget: opvæksten,
  voksenlivet, på tværs af livet). Det valgte står i "Din bog" ved siden af
  (desktop) eller over knappen (mobil). Ét kapitel (version 2) tillader 5-8
  emner, Livshistorie 8 til hele kataloget (14).

De to måder vælges med en kontakt i to dele, så valget ikke ligner emnerne.

**Rækkefølgen** lægges i selve trinnet: emnerne i "Bogens indhold" (Hjælp mig
på vej) og i "Din bog" (Jeg vælger selv) trækkes på plads i håndtaget
(`SortableKeys`). Med tastaturet tager man fat med mellemrum, flytter med
pilene og slipper med mellemrum, og skærmlæseren får det at vide på dansk.
"Din bog" står ved siden af kataloget på desktop og under det på mobil.
"Begynd din historie" gemmer emnerne i den rækkefølge. "Ret emner" har samme
opbygning som "Jeg vælger selv": kataloget og "Din bog", hvor rækkefølgen
rettes, og valgene toner ud bag knappen i bunden.

Ingen af dem bruger AI. Bogens emner er de valgte i brugerens rækkefølge
(`bookTopics`), gemt som listen i `book_setup_steps`, og api, interview og
worker læser dem samme sted fra. Interviewet spørger i den rækkefølge, og
dispositionen følger den. Uden et valg gælder forslagene i katalogets
rækkefølge.
Eftermæle og Fortæl frit har ikke trinnet, og bøger fra version 1 heller
ikke: de beholder skabelonens faste emner.

**Undervejs** kan brugeren ændre retning, mens bogen er i interviewet:

- **Ret emner** på storyflowet (`/books/:id/topics`) vælger emner til og fra
  og lægger dem i en ny rækkefølge. Et emne med svar kan ikke fjernes (låst i
  appen, 409 fra api'en), så intet svar går tabt. Er der fortalt nok til
  bogen, hedder linket og siden **Tilføj emne**, og siden siger, at et nyt
  emne skal fortælles, før man kan gøre klar til bogen (besluttet 26. nov. 2026) Har bogen
  skabelonens højeste antal emner, står linket ikke (`full` i `BookStory`).
- **Spring emnet over** i interviewet fjerner emnet fra bogen.
- **Et andet spørgsmål** i interviewet skifter et hovedspørgsmål uden svar
  til en anden af de formuleringer, der passer til livsfasen, eller til et
  sekundært spørgsmål, uden at gå videre til næste trin. En ældre app uden valg bytter det
  første til den næste (`nextInCycle`).

Et emne med svar kan ikke fravælges, og et hovedspørgsmål med svar kan ikke
få en anden formulering, så intet svar forsvinder, og svarene hører til det
spørgsmål, der blev stillet. Et
fravalgt emne mister sit valg af formulering i `book_prompt_choices`, så det
ikke tæller med i udvælgelsen.

### Data

| Hvor | Felt | Betydning |
| --- | --- | --- |
| `profiles` | `name`, `birth_date` | Udfyldes på `/welcome`. Mindst `MIN_AGE` (15) år |
| `books` | `template`, `title` | Sættes ud fra bogtypen |
| `books` | `code` | Kort kode til adressen (`/books/k7qm2xpa`). Api'ens `BookIdPipe` tager imod koden eller uuid'en og giver uuid'en videre, så gamle links virker. Uuid'en er stadig bogens id overalt indenfor |
| `book_setup_steps` | `answers`, `completed_at` | Én række pr. bog og trin. Svarene gives til AI'en, når bogen skrives |
| `book_access` | række med `role = creator` | Oprettes sammen med bogen. Styrer hvem der ser den |

**Svar pr. trin.** Hvert trin har sit eget zod-skema i `SetupAnswersSchema`
(`@storvify/shared`), og api'en validerer svaret, før det gemmes som jsonb.
Et nyt trin kræver derfor kun et nyt skema og en værdi i `SetupStepSchema`,
ikke en ny kolonne (check-constrainten på `step` skal dog udvides).

| Trin | Svar |
| --- | --- |
| `type` | `{ templateId }` |
| `topics` | `{ mode: 'suggested' \| 'custom', topics, ownTitle? }`. Kun bogtyper med emnekatalog eller perioder. "Ret emner" skriver `mode: 'custom'`. Ved en periode er `topics` perioden og de faste kapitler, og `ownTitle` er navnet på brugerens egen periode (`own`) |

`voice` (`{ readAloud }`) er udgået. Gamle rækker ligger der stadig, og
check-constrainten tillader dem, indtil de fjernes sammen i en senere migration.

**Check og genoptagelse.** `completed_at` er markeringen af, at et trin er
klaret. Næste trin er det første af bogens trin uden `completed_at`
(`nextSetupStep`). Bogens trin følger af skabelonen: `type`, og `topics` når
den har et emnekatalog, og det sendes med hver bog som `setupStep`. Overblikkets
"Fortsæt hvor du slap" og `/books/:id/setup/:step` bruger det til at åbne det
rigtige trin.

Bogtypen står både i `book_setup_steps` (svaret) og i `books.template`
(skabelonen, bogen skrives med). De skrives i samme transaktion.

`books.setup_step` er udfaset og fjernes i en senere migration.

Reglerne ligger i `@storvify/shared`, så app, api og senere mobil bruger de
samme: `UpdateProfileSchema`, `isProfileComplete`, `SETUP_STEPS`,
`SetupAnswersSchema`, `nextSetupStep` og `bookProgress`.

### Api

| Kald | Gør |
| --- | --- |
| `GET /me`, `PATCH /me` | Læser og gemmer navn og fødselsdag |
| `GET /books`, `GET /books/:id` | Kun bøger med adgang i `book_access` |
| `POST /books` | Opretter bogen, når opsætningen er færdig, med bogtypen og emnerne klaret. Uden emner står bogen på emnetrinnet (ældre apps) |
| `GET /books/templates/:type/topics` | Emnekataloget for en bogtype, før bogen findes. 404 når bogtypen ikke har et |
| `GET /books/:id/setup` | Svarene fra de klarede trin |
| `GET /books/:id/story` | Bogens emner med hovedspørgsmål (`mainQuestions`, i rækkefølge), ledetråde, status, antal svar og åbne opfølgende spørgsmål |
| `GET /books/:id/topics` | Emnekataloget med valgte, foreslåede og besvarede emner |
| `PUT /books/:id/topics` | Retter bogens emner, mens den er i interviewet |
| `POST /books/:id/topics/:emne/question` | Bytter formuleringen af et af emnets hovedspørgsmål (`question`), før det har svar |
| `POST /books/:id/setup` | Gemmer et trins svar og markerer det klaret. Kan gemme et nået trin igen, ikke springe frem |
| `GET`, `POST /books/:id/facts` | Bogens story bible, og start af udtrækket. Se `docs/BOOK_PIPELINE.md`, fase 2 |
| `GET /books/:id/memories` | Minderne i Fortæl frit med taletid og minimum |
| `GET`, `POST /books/:id/outline`, `POST …/choose` | Dispositionen og nyt forsøg. `choose` bruges kun af bøger fra før, der stadig venter på et valg. Se `docs/BOOK_PIPELINE.md`, fase 3 |
| `GET /books/:id/audio` | Oplæsningen af hele bogen: stemmen og hvert kapitels status. 404 for en bog uden oplæsning |
| `GET /books/:id/audio/:chapterId` | Et kapitels lyd til afspilleren: signeret url (en time), længde og ordenes tider. 404, før kapitlet har lyd |
| `POST /books/:id/write` | Nyt forsøg, når skrivningen er fejlet. Skrivningen starter ellers af sig selv, når formen er valgt. Se `docs/BOOK_PIPELINE.md`, fase 4 |
| `DELETE /books/:id` | Sletter bogen (kun skaberen). Se "Sletning af en bog" i `docs/DOMAIN.md` |

Alle kræver Supabase-token (`AuthGuard`).

### Fremskridt

Api'en sender `progress` med hver bog: `stage` (hvilket synligt trin),
`percent` (0-100) og `actor` (`user` = din tur, `storvify` = vi arbejder).
Appen udregner intet selv.

Regler for procenten:

- Den viser det, brugeren oplever, ikke de interne job.
- Hvert synligt trin har en vægt, så procenten afspejler tid og arbejde for
  brugeren. Inde i et trin bevæger den sig, når noget kan måles (fx dækkede
  emner i interviewet).
- Den går aldrig baglæns og bliver først 100, når bogen er købt, skrevet,
  godkendt og læst op.

Trinene, deres vægte og hvis tur det er står i `STAGES` i
`packages/shared/src/flow.ts`, og `bookProgress` udregner procenten ud fra
vægtene i bogens flow (`resolveFlow`). Opsætningen vejer 5 %. Når den er
færdig, skifter `stage` til `interview` eller `memories`. Interviewet måles
ikke endnu, så der er **5 % loftet**. Smagsprøven, stemmevalget og købet
vejer 10 % og står før skrivningen af resten (betalingsmuren efter kapitel
1, besluttet 15. nov. 2026, `docs/DOMAIN.md`). Mens kapitel 1 skrives, er
trinnet `sample` vores tur, og siden er storyflowet. Gennemlæsningen vejer
10 % og oplæsningen (`voicing`, vores tur) 5 %, målt i kapitler med lyd.
Minderne i Fortæl frit måles i
fortalte minutter op til minimum (se **Fortæl frit**).

## Plan (udkast)

Rækkefølge og vægte er et første bud og skal justeres, når trinene bygges.

| Trin | Statusser | Vægt | Hvis tur | Måles inde i trinnet |
| --- | --- | --- | --- | --- |
| Opsætning | `draft` | 5 % | Din | |
| Mini-guide | | 0 % | Din | |
| Interview | `interviewing` | 45 % | Din | `completeness` (andel dækkede emner) |
| Fakta | `facts_review` | 5 % | Din | |
| Disposition | `outline_review` | 5 % | Vores | |
| Smagsprøve, stemme og betaling (kapitel 1 skrives først) | `awaiting_payment` | 10 % | Vores, så din | |
| Bogen bliver til (resten efter købet) | `writing` | 15 % | Vores | Kapitler skrevet |
| Gennemlæsning | `text_review` | 10 % | Din | |
| Oplæsning (hele bogen) | `voicing` | 5 % | Vores (brugerens, når et afsnit ikke kunne læses op) | Kapitler med lyd |
| Klar | `ready` | = 100 % | | |

- **Stemmen vælges på smagsprøven.** Trinnet `voice` er udgået (14. nov.
  2026); `sample` (10 %, din tur) har overtaget dets vægt. Hele bogen
  læses op i trinnet `voicing` efter godkendelsen, og bogen er klar, når
  lyden er færdig. Afspilleren kommer senere.
- **Mini-guide i stedet for smagsprøve.** Guiden er bygget (se **Forløb**).
  Smagsprøven fra `docs/DOMAIN.md` er ikke en del af flowet nu. Hvordan og om
  den kommer tilbage, er ikke afklaret.
- **Statusserne** i `packages/shared/src/status.ts` er stadig stilladset
  (`draft, interviewing, writing, ...`). De skiftes til målflowet, når de
  enkelte trin bygges. Check-constrainten udvides først og strammes i en
  senere migration.
- **Gavemodtagere** har en betalt bog og springer de trin over, der ikke gælder
  dem. Procenten starter så højere.

### Samtykke

Besluttet 9. nov. 2026. Der er ét flow for alle: man kan altid både tale og
skrive, og kun kloningen af stemmen kræver et ekstra ja. Hvorfor og hvad
samtykkerne dækker juridisk står i `docs/DOMAIN.md` ("Samtykke"). Tekstudkast
og regler for UI'et ligger på Notion-siden "Samtykke".

| | Samtykke 1: Din fortælling | Samtykke 2: Din stemme |
| --- | --- | --- |
| Krav | Ja. Uden det kommer man ikke forbi `/welcome` | Nej, frivilligt |
| Dækker | Vi optager, skriver ned og bruger det, brugeren fortæller, også følsomme oplysninger, med hjælp fra ElevenLabs og Anthropic | En kopi af stemmen, så bogen kan læses op med den |
| Hvornår | På `/welcome`, én gang pr. konto | Før mini-guiden, ellers i købsboksen på smagsprøven |
| Trækkes tilbage | Ved at slette kontoen | Under indstillinger. Stemmeprøven slettes straks |

Det kræver ikke samtykke at tale. Mikrofonen kræver kun browserens egen
tilladelse, og optagelsen er dækket af samtykke 1.

Skærmene i rækkefølge:

1. **Login / opret konto.** Intet flueben.
2. **`/welcome`.** Navn, fødselsdag og **samtykke 1 som sit eget flueben**
   (bygget 3. dec. 2026). Vilkår og privatliv har intet flueben: de accepteres
   med "Fortsæt", som linjen over knappen siger. Under samtykke 1 et valgfrit
   flueben til **analyse** (samtykke 3, bygget), som også kan ændres under
   Indstillinger → Privatliv. Det må ikke lægges ind i
   vilkårene eller i fluebenet for dem. "Læs mere" folder kort ud, hvad vi gør
   med fortællingen. Gavemodtagere kommer gennem samme skærm, når de aktiverer
   gavekortet, så det er fortælleren selv, der siger ja.
3. **Opsætning og mini-guide.** Før mini-guiden spørges om samtykke 2:
   "Skal bogen læses op med din stemme?", med værdien og to lige tydelige
   knapper: "Ja, brug min stemme" og "Nej tak". Ja gemmes på kontoen. Nej gemmes ikke, men
   huskes pr. bog på enheden, så spørgsmålet ikke kommer igen. Browseren
   spørger om mikrofonen første gang, brugeren trykker optag.
4. **Interviewet.** Optageknappen er det primære, "Skriv i stedet" er der
   altid. Der er intet tidspunkt, hvor man kun kan det ene.
5. *Udgår.* Kortet midt i interviewet er erstattet af spørgsmålet på skærm 3.
6. **Købsboksen på smagsprøven** (efter gennemlæsningen). Når kapitel 1
   er skrevet til en ubetalt bog, får brugeren én mail (`sample`) med et link hertil. Brugeren vælger
   stemmen: Ida, Mads eller "Din stemme". Er der en prøve, kan egen stemme
   høres og vælges med det samme. Ellers viser boksen tilbuddet og fluebenet
   for samtykke 2, og et ja klipper prøven ud af interviewet eller fører til
   den guidede optagelse i boksen. Nej er at vælge Ida eller Mads, og brugeren
   kan skifte frem og tilbage, til bogen er købt. Teaseren med egen stemme er
   testen af klonen: under den står "Lyder det ikke som dig? Indtal igen",
   som åbner den guidede optagelse og laver teaseren om med den nye prøve.
   Blev lyden fra interviewet afvist for svag stemme eller støj, viser boksen
   den guidede optagelse med det samme og siger hvorfor. Den guidede
   optagelse tjekkes for det samme, før den kan gemmes.
7. **Bogen bliver læst op** (`voicing`). Vores tur, intet at acceptere.
8. **Indstillinger.** Begge samtykker med dato. Stemmen kan slås fra, og det
   sletter prøven. Samtykke 1 trækkes tilbage ved at slette kontoen, og teksten
   siger, at bøgerne så slettes.

Målet er, at så mange som muligt siger ja til stemmen, for oplæsning med egen
stemme er hele idéen. Men et samtykke, der er presset frem, er ugyldigt, så vi
overbeviser med værdi, aldrig med pres. Det må UI'et ikke:

- sætte et flueben på forhånd
- samle samtykke 1 og 2 i én afkrydsning
- gøre nej-knappen svagere end ja-knappen
- give dårlig samvittighed ("Er du sikker på, at dine børnebørn aldrig skal
  høre din stemme?")
- spørge om stemmen andre steder end på skærm 3 og 6
- gøre noget sværere for dem, der siger nej

Åbent:

- Samtykket på kontoen holder kun, så længe den, der har kontoen, også
  fortæller. Mindebog og kærlighedshistorie skal se på det igen.
- En jurist skal læse teksterne til skærm 2 og 3, før de bygges.

## Fortæl frit

Idéen kommer fra Notion ("Fri tale - fortæl frit i stedet for interview").
Besluttet 5. nov. 2026: Fortæl frit er den fjerde bogtype (`free`), ikke et
valg oven på de andre. Flowet er frit i stedet for guidet, og det følger af
bogtypen (`storyMethod` i `packages/shared/src/flow.ts`, se
`docs/BOOK_FLOWS.md`). Hver optagelse hedder et **minde**.

### Bygget

- **`/books/:id/memories`** (`routes/memories.tsx`) er trinnet `memories` i
  stedet for storyflow og interview. Øverst "12 af 45 min" med en
  fremdriftsbjælke, så listen over minder (nyeste først), og nederst samme
  bund som interviewet (27. nov. 2026): den sandfarvede bund med mikrofonen i
  midten og "Skriv" til højre, optagelsen i `RecordingCard` (pause, fortsæt,
  forfra og "Gem minde", der gemmer med det samme), og "Skriv" skifter bunden
  til et tekstfelt i indspillerens farver med "Tal i stedet". Et valgt
  spørgsmål fra "Luk hullerne" står over mikrofonen og over tekstfeltet.
  Tekstfeltet midt på siden er fjernet. Over listen står én idé
  at fortælle ud fra (12 i alt, nogle fra Notion-listen) med "En anden idé";
  efter hvert gemt minde står den næste. Idéen står ikke, mens der er åbne
  spørgsmål fra "Luk hullerne", for de bygger på det, der er fortalt
  (27. nov. 2026).
- **Et minde** er en `interview_messages`-række uden emne (`topic_key` er
  null, migration 0013). Det gemmes med de samme kald som interviewets svar
  uden `topicKey`, så upload og Scribe-transskription genbruges uændret.
  Api'en afviser et emne på en fri bog og kræver et på en guidet.
- **`GET /books/:id/memories`** giver minderne, samlet taletid og minimum.
- **Minimum** er 45 minutter for alle (`FREE_TALK_MINIMUM_MINUTES`), fra
  regnestykket for 10 sider (`bookMinutes`, 4,5 minutter pr. side). Taletiden måles i ord (130 ord/min,
  `memoryMinutes`), så pauser ikke tæller. Indtil lyden er transskriberet,
  tæller dens længde. Når minimum er nået, står der, at der er nok til bogen.
  `POST /books/:id/facts` afviser en fri bog under minimum (409). Derfra går
  en fri bog samme vej som en guidet: fakta, disposition uden faste emner
  (Opus finder opbygningen i fakta, `docs/BOOK_PIPELINE.md`, "Fortæl frit i
  pipelinen") og skrivning.
- **Luk hullerne (#60).** Når minimum er nået, viser siden "Vil du fortælle
  lidt mere?" med op til fem korte spørgsmål om det, der er nævnt uden en
  historie (`GET /books/:id/gaps`, `docs/BOOK_PIPELINE.md`, 1b). "Fortæl om
  det" sætter spørgsmålet over optageknappen, og det næste minde besvarer
  det. "Spring over" fjerner det. "Gør klar til bogen" kan trykkes hele
  tiden.
- **Bogkortet** viser ikke kapitler for en bog uden kapitler, kun hvornår den
  sidst var i gang.
- **Fremskridt:** `memories` vejer det samme som interviewet (45 %), og
  procenten følger taletiden op til minimum: 5 % ved start, 50 % ved 45
  minutter. Derover står den stille, indtil bogen skrives.

### Idéer til senere

- **Fortæl hvor som helst.** Hurtigknap på bogkortet, så et minde er ét tryk
  væk. Senere et telefonnummer, man kan ringe til og fortælle (vigtigt for
  ældre uden app), og genvej på mobilens hjemmeskærm.
- **Livslinjen.** Efter hvert minde trækker AI'en personer, steder og årstal
  ud og placerer mindet på en tidslinje. Brugeren ser, hvad der er fortalt,
  og hvor der er huller ("Du har ikke fortalt om tiden i Aarhus endnu").
- **Spørgsmål fra familien.** Den, der gav bogen i gave, eller andre med
  adgang, kan sende et spørgsmål ("Farmor, hvordan mødte du farfar?"). Det
  vises som et blødt forslag, ikke et krav.
- **Fortæl ud fra et billede.** Man tager et foto af et gammelt billede eller
  en ting og fortæller om det. Billedet kan komme med i bogen.
- **Blide påmindelser.** Valgfri ugentlig påmindelse med ét spørgsmål fra
  listen i Notion ("Hvilke begivenheder står tydeligst for dig?").
- **Bind efter bind.** Man stopper ikke med at fortælle, når bogen er skrevet.
  Nye minder samles til næste bind, fx én bog om året. Passer til et
  abonnement.

### Åbent

- Skal minimum afhænge af produktet (kort eller lang bog), når prisen er
  besluttet?
- Skal der være en tidsgrænse, så man får sin bog, selv om minimum ikke er
  nået (fx efter 3 måneder med det, man har)?
- Kapitler: kronologisk, tematisk eller det, AI'en finder? Ser brugeren
  dispositionen først (`outline_review`)?
- Skal en guidet bogtype senere også kunne fortælles frit?

## Åbne spørgsmål

- Skal bogtypen kunne skiftes, efter opsætningen er færdig?
- Hvad sker der med en bog, hvis opsætning aldrig bliver færdig?
