# Opfølgende spørgsmål i interviewet ("Fortæl mere")

Spec, 15. nov. 2026. Bygger på "Storyflowet" og "Interviewet" i
`docs/STORY_FLOW.md`, "Svarene" og "Luk hullerne" i `docs/BOOK_PIPELINE.md` og
"Samtykke" i `docs/DOMAIN.md`. Første byggede del af opfølgningen i issue #14.

## Mål

Når alle emner har et svar, men bogen ikke er fuld nok, har brugeren i dag
intet nyt at svare på: "Fortæl mere" åbner det samme hovedspørgsmål med de
samme ledetråde. Det skal i stedet give brugeren et spørgsmål, der bygger på
det, de har fortalt.

Efter hvert svar laver AI'en tre spørgsmål til emnet: to, der går et lag
dybere i noget, der er nævnt, og ét i en retning, der slet ikke er berørt.
Interviewet får en runde 2, hvor de stilles ét ad gangen, og knappen "Fortæl
mere" på emnesiden flyttes op, hvor den kan ses.

## Sådan er det i dag

```
alle emner har et svar, bogen under 70 % fuld (enoughForBook)
  → overblikket: "Fortsæt"
  → interviewet: "Alle emner har et svar. Fortæl lidt mere, før vi samler bogen"
  → "Gå dine svar igennem"
  → et emne (/books/:id/answers/:emne)
  → nederst under hele teksten: "Fortæl mere"
  → interviewet på emnet: samme hovedspørgsmål og ledetråde igen
```

## Beslutninger

| Spørgsmål | Valg |
| --- | --- |
| Model | Claude Haiku 5.5 (`claude-haiku-5-5`) på mellem indsats skriver spørgsmålene. Jev tjekker hvert spørgsmål bagefter (rettet 15. nov. efter eval: Haiku alene lavede en fejl i cirka hvert ottende). Opus bruges ikke |
| Hvor mange | Op til to uddybende (`deeper`) og ét nyt spor (`new_angle`) pr. emne. Færre, når Jev sorterer nogen fra, eller emnet ikke har to ting at uddybe |
| Hvornår laves de | Hver gang et svar under emnet har fået tekst: efter transskriptionen af et lydsvar, og når et skrevet svar gemmes. Kun guidede bøger i trinnet `interview` |
| Hvad får Haiku | Fortællerens navn, emnets titel, de andre emners titler, alle bogens svar med emne, og de spørgsmål, der allerede er stillet til emnet |
| Hvor dybt | Opfølgningsstigens trin 1-3 (konkret, hvem, sanser). Aldrig trin 4-5 (tanker, betydning) |
| For personligt | Der spørges ikke ind til sygdom, død, skilsmisse, konflikter, tro, seksualitet, politik eller økonomi, heller ikke når fortælleren selv har nævnt det. Haiku vælger noget andet at spørge om |
| Gamle spørgsmål | Nye spørgsmål afløser de åbne (`replaced`). Besvarede bliver stående, fordi svaret peger på dem |
| Flowet | Runde 2 i interviewet: ét spørgsmål ad gangen, emnet med mindst fortalt først |
| Når bogen har nok | "Gør klar til bogen" er stadig hovedknappen. "Fortæl mere først" står ved siden af som andet valg |
| Er spørgsmålene ikke klar | Interviewet viser emnets hovedspørgsmål, som i dag. Intet venter på AI'en |
| "Et andet spørgsmål" | Bladrer mellem emnets tre spørgsmål og til sidst hovedspørgsmålet. Intet gemmes |
| Svar og spørgsmål | Et svar på en opfølgning peger på spørgsmålet (`follow_up_id`), så fakta og kapitler får spørgsmålet som kontekst |
| "Fortæl mere" på emnesiden | Eget kort: under titlen på mobil, øverst i højre kolonne på desktop. Ingen ekstra knap i bundbjælken |
| Fortæl frit | Ikke med. Den har "Luk hullerne" |
| Samtykke | Ingen ny behandling: svarene sendes i forvejen til Anthropic til story bible og til ElevenLabs lige efter hvert svar. Nyt er kun tidspunktet for Anthropic. Se "Data og levetid" |

Der er ingen knap i bundbjælken på desktop, fordi højre kolonne står fast
(`lg:sticky`), så kortet altid kan ses. På mobil fylder "Gem ændringer" og
"Annuller" allerede bjælken.

Der er ingen "Spring over", der gemmes. Kan brugeren ikke lide et spørgsmål,
bladrer de videre eller går til næste emne. Nye spørgsmål kommer, når der er
fortalt mere under emnet.

## Brugerens vej

```
runde 1 (som i dag)
  interviewet: ét hovedspørgsmål pr. emne
       hvert svar får tekst → workeren laver tre spørgsmål til emnet

alle emner har et svar, bogen under 70 % fuld
  → overblikket: "Fortæl mere"                    (i dag: "Fortsæt")
  → interviewet, runde 2 (?more=1)
       emnet med mindst fortalt først
       opfølgningen som overskrift · "Et andet spørgsmål" · "Næste emne"
       svar gemmes → næste emne i rækkefølgen
  → bogen når mærket: "Du har fortalt nok til en hel bog"
       "Gør klar til bogen" · "Fortæl mere" · "Gå dine svar igennem"

fra et emne i "Dine svar" (/books/:id/answers/:emne)
  → kortet "Fortæl mere" øverst med emnets tre spørgsmål
  → "Fortæl om det" → interviewet på det spørgsmål (?topic=&followUp=)
```

## Spørgsmålene

**Prompten** er `follow-up-questions` v1 på dansk og engelsk i
`packages/prompts/src/follow-ups.ts`, registreret som de andre. Reglerne i
prompten:

- Ét spørgsmål ad gangen, højst 15 ord, i du-form og i et varmt, almindeligt
  sprog. Ingen ja/nej-spørgsmål, ingen indledning.
- **Uddybende:** tager fat i noget, fortælleren selv har sagt under emnet, og
  spørger efter én bestemt dag eller situation, hvem der var der, eller hvad
  man kunne se, høre og lugte. Opfinder aldrig detaljer.
- **Nyt spor:** hører under emnets titel, men handler om noget, der ikke er
  nævnt noget sted i bogen. Det må ikke høre til et af de andre emner.
- Spørger ikke om noget, der allerede er fortalt, eller som allerede er
  spurgt om.
- Grænserne under "Hvor dybt" og "For personligt" i tabellen ovenfor.

**Trinnet** er `followUpQuestions` i `apps/worker/src/ai/steps.ts`, ved siden
af `findGaps`, med `parse(hooks, 'follow_up_questions', …, { haiku: true })`
og struktureret svar: `{ deeper: string[] (højst 2), newAngle: string }`.
Tomme spørgsmål kommer ikke med. Svarene gives som i de andre trin
(`renderAnswers`, hvor hvert svar står med sit emnes titel), og prompten
nævner titlen på det emne, spørgsmålene skal handle om.

**Jevs tjek.** Haiku laver to slags fejl, som koden ikke kan se: den spørger
om noget, der allerede er fortalt, og den går ud fra noget, der ikke er.
`checkFollowUps` i `apps/worker/src/ai/jev.ts` stiller Jev to ja/nej-spørgsmål
pr. spørgsmål, i ét kald med hele bogens svar: fortæller svarene allerede det
(`told`), og går spørgsmålet ud fra noget, der ikke står i svarene
(`assumes`)? Et spørgsmål vises kun, når `told` er højst 0,6 og `assumes`
højst 0,8 (`passesFollowUpCheck` i `packages/shared`). Grænserne er målt på
det opdigtede interview og er et første bud. Fejler Jev, fejler jobbet og
prøves igen, så et spørgsmål aldrig vises utjekket. Logges som
`follow_up_check`.

**Pris.** Et kald er højst ca. 10.000 input-tokens (hele bogen på 45
minutter) og 150 output-tokens: ca. $0,001. Med 20-30 kald pr. bog er det
ca. $0,02-0,03. Overslag ud fra priserne i `docs/BOOK_PIPELINE.md`, ikke målt.
Kaldene logges i `ai_usage` som `follow_up_questions` og tæller med i loftet
pr. bog (`bookAiHooks`).

## Data

Migration 0036, kun udvidelse (ny tabel og en kolonne, der må være tom), så
gamle bundles og api'en fra før virker uændret.

**Ny tabel `topic_follow_ups`** (`packages/db/src/schema/follow-ups.ts`):

| Kolonne | Type | Betydning |
| --- | --- | --- |
| `id` | uuid, pk | |
| `book_id` | uuid, fk `books`, cascade | |
| `topic_key` | text | Emnet i bogens skabelon |
| `kind` | text, check | `deeper` eller `new_angle` |
| `text` | text | Spørgsmålet på bogens sprog |
| `status` | text, check | `open`, `answered` eller `replaced` |
| `prompt_version` | text | Fx `follow-up-questions@1` |
| `created_at` | timestamptz | |

Indeks på (`book_id`, `topic_key`). RLS slået til uden policies, som
`interview_messages`: kun api og worker læser og skriver.

**Ny kolonne `interview_messages.follow_up_id`** (uuid, må være tom, fk
`topic_follow_ups`, `on delete set null`). Tom for svar på hovedspørgsmålet og
for minder.

Typer og regler i `packages/shared/src/follow-ups.ts`:

```ts
FollowUpKindSchema    // 'deeper' | 'new_angle'
FollowUpStatusSchema  // 'open' | 'answered' | 'replaced'
TopicFollowUpSchema        // { id, kind, text }: det, appen får
FollowUpJobSchema     // { bookId, topicKey }
followUpOrder(topics) // emnernes nøgler, mindst fortalt først
```

`QUEUES` får `followUps: 'follow-ups'`.

## Worker (`apps/worker`)

**Ny kø `follow-ups`** med jobbet `{ bookId, topicKey }`. Intet fast job-id:
to job til samme emne giver bare to afløsninger efter hinanden. Jobbet lægges
i køen to steder:

1. Transskriptionsjobbet, når et lydsvar har fået tekst, og svaret har et emne.
2. Api'ens `saveText`, når et skrevet svar til et emne er gemt.

**Jobbet** (`apps/worker/src/follow-ups`):

1. Hent bogen (`loadBook`). Stop, hvis den er væk, ikke er guidet, eller har
   en række i `story_bibles`: så er fakta startet, og interviewet er slut.
2. Hent svarene (`loadAnswers`). Stop, hvis emnet ikke har et svar med indhold.
3. Hent de spørgsmål, der er stillet til emnet før (alle statusser), og kald
   `followUpQuestions`.
4. I én transaktion: sæt emnets `open` spørgsmål til `replaced`, og indsæt de
   nye som `open`.

Fejler kaldet, prøver BullMQ igen (3 forsøg som `gaps`). Fejler det endeligt,
er der ingen spørgsmål, og interviewet viser hovedspørgsmålet. Der er ingen
status at vise og intet at starte igen: næste svar under emnet lægger et nyt
job. Logs og job indeholder kun id'er og emnets nøgle.

**Eval.** `pnpm -F @storvify/worker eval:follow-ups` kører trinnet for hvert
emne i `apps/worker/src/eval/interview-da.json` mod den rigtige API og skriver
spørgsmålene og prisen til `eval-output/`. Spørgsmålene læses af os, før
fase 5 viser dem til nogen.

## API (`apps/api`)

**`GET /books/:id/story`.** Hvert emne i `BookStorySchema` får
`followUps: TopicFollowUp[]` (default `[]`, så en ny app tåler en ældre api): emnets
`open` spørgsmål, uddybende først. Tom for emner uden svar og for bøger uden
for interviewet.

**Gem et svar.** `SaveTextAnswerSchema` og `SaveAudioAnswerSchema` får
`followUpId` (uuid, valgfri). Er den sat:

- Spørgsmålet skal høre til bogen og til svarets emne, ellers 400.
- Svaret gemmes med `follow_up_id`, og spørgsmålet får status `answered`, også
  hvis det nåede at blive `replaced`, mens brugeren svarede.

**`GET /books/:id/interview/answers`.** `AnswerSchema` får
`question: string | null` (default `null`, så en ny app tåler en ældre api):
teksten på det spørgsmål, svaret blev givet til. Null for svar på
hovedspørgsmålet.

**Læringen af hovedspørgsmål** (`choosePrompt` i `books.service.ts`) tæller
kun lyd fra svar uden `follow_up_id`, så opfølgningerne ikke får en
formulering til at se bedre ud, end den er.

`enoughForBook`, minutterne pr. emne og fremskridtet i procent ændres ikke.
Et svar på en opfølgning er et almindeligt svar under emnet.

## App (`apps/app`)

Alle tekster ligger i `da.json` og `en.json`. Reglen "stemmen først" gælder:
knapperne hedder "Fortæl mere" og "Fortæl om det", og "Skriv i stedet" er
stadig andet valg.

**Interviewet (`pages/book/interview.tsx`).**

- Har det viste emne svar og åbne spørgsmål, er overskriften en opfølgning i
  stedet for hovedspørgsmålet. Over den står, hvilken slags det er ("Uddyb
  det, du fortalte" eller "Et nyt spor"). Ledetrådene vises ikke, fordi de
  hører til hovedspørgsmålet.
- "Et andet spørgsmål" bladrer lokalt: opfølgningerne i rækkefølge og til
  sidst hovedspørgsmålet med sine ledetråde, og så forfra. Det erstatter
  ikke byttet af hovedspørgsmålet for emner uden svar.
- Gemmes et svar, mens en opfølgning står som overskrift, sendes dens id med
  (`followUpId`).
- `?topic=<emne>&followUp=<id>` åbner emnet på det spørgsmål. Findes det ikke
  længere blandt de åbne, vises emnets første.
- **Runde 2 (`?more=1`).** Rækkefølgen er `followUpOrder` med minutterne fra
  svarene, lagt når runden begynder. Runden starter på det første emne i
  rækkefølgen, der har et spørgsmål klar, fordi spørgsmålene til et svar, der
  lige er gemt, først er klar lidt efter. Efter et gemt svar
  går den til næste emne i rækkefølgen og forfra efter det sidste. "Næste
  emne" gør det samme uden at gemme. Når bogen når mærket undervejs (`enough`
  skifter til sand), vises slutskærmen én gang.
- **Slutskærmen (`Finished`).** Under mærket: "Fortæl mere" er hovedknappen og
  starter runde 2; "Gå dine svar igennem" er andet valg. Over mærket: som i
  dag, og "Fortæl mere" kommer til som tredje valg.

**Overblikket (`pages/book/story.tsx`).** Når alle emner har et svar, og
bogen er under mærket, hedder hovedknappen "Fortæl mere" og går til
`/interview?more=1`, og kortet viser "Fortæl lidt mere, så er der nok til
bogen" der, hvor næste emne ellers står. Over mærket står "Fortæl mere først"
ved "Se dine svar", ikke i den faste bund på mobil.

**Dine svar (`pages/book/answers.tsx`).**

- *Listen:* boksen "Fortæl mere" i højre kolonne vises også, når alle emner
  har et svar. Den fører så til runde 2 i stedet for til næste tomme emne.
- *Emnesiden, fase 1:* blokken "Tilføj mere om emnet" ("Fortæl mere", "Skriv
  mere i stedet" og noten) flyttes ud af bunden af tekstkortet til sit eget
  kort: lige under titlen på mobil og øverst i højre kolonne på desktop, over
  "Det spurgte vi om". Kun mens svarene kan rettes (`editable`).
- *Emnesiden, fase 5:* kortet viser emnets åbne spørgsmål, hvert med
  "Fortæl om det" (`?topic=&followUp=`). "Skriv mere i stedet" bliver
  stående. Uden spørgsmål ser kortet ud som i fase 1.
- *Emnesiden, fase 5:* et afsnit, der er svar på en opfølgning, får
  spørgsmålet stående over sig i lille, dæmpet skrift (`question`), så et
  kort svar giver mening, når man læser teksten igennem.

## Pipeline: spørgsmålet som kontekst

Rettet 15. nov. 2026 efter eval. Et svar på en opfølgning er ofte kort ("Det
var min bror Poul"), så story bible skal kende spørgsmålet. Men spørgsmålet er
skrevet af AI'en, og et kort svar bekræfter stiltiende det, spørgsmålet går ud
fra. Derfor når spørgsmålet kun bogen gennem fakta, som fortælleren har
godkendt:

- **Story bible ser spørgsmålet.** `loadAnswers` henter spørgsmålets tekst
  med, og `renderAnswersWithQuestions` skriver det på linjen under svarets
  mærke med en pil foran (`↳ "…"`). `story-bible` v3 siger, at spørgsmålet er
  kontekst og aldrig kilde.
- **Jev tjekker kun mod selve svaret.** Et faktum, der læner sig på
  spørgsmålet, får derfor `supported = false` og står under "Tjek venligst",
  hvor fortælleren bekræfter eller retter det. `quoteInSource` tjekker også
  kun mod svaret.
- **Forfatteren ser ikke spørgsmålene.** Skrivebrief, kapitler, kodetjek og
  faktatjek af kapitler får de godkendte fakta og fortællerens egne svar
  (`renderAnswers`), ikke spørgsmålene.
- **Nye opfølgende spørgsmål** ser de gamle spørgsmål og svar, så de ikke
  spørger om det samme igen.

**Målt i eval** (`interview-follow-ups-da.json`, hvor ét spørgsmål går ud fra
en bryllupsrejse til København, som aldrig er nævnt):

- Med spørgsmålet som kilde for Jev blev "Smørrebrød og regn hele tiden ·
  bryllupsrejsen" et støttet faktum i én af to kørsler. Mod svaret alene
  giver Jev det 0,31, så det markeres.
- Med spørgsmålet i forfatterens input skrev briefen "bryllupsrejsen til
  København" i to af to kørsler, også med en note om, at spørgsmålet ikke er
  en kilde. Uden spørgsmålet nævner briefen den ikke.
- Prisen er flere fakta til fortælleren: i sidste kørsel blev 3 af 33 fakta
  markeret, alle tre fordi de bygger på et spørgsmål (fx "bal med Liss", hvor
  kun spørgsmålet nævner Liss).

**Kendt begrænsning.** Et kort svar uden et godkendt faktum står uden
sammenhæng hos forfatteren. I eval blev "smørrebrød og regn" lagt ved
brylluppet i stedet for at blive udeladt. I det rigtige flow ser fortælleren
de markerede fakta først, og eval springer det trin over.

## Data og levetid

Række til "Bogens data" i `docs/RETENTION.md`, og svarene på de fem spørgsmål:

1. **Formål:** at give brugeren noget konkret at fortælle videre om, og at
   give AI'en spørgsmålet som kontekst for svaret.
2. **Levetid:** så længe bogen findes. Besvarede spørgsmål hører til svaret.
   Åbne og afløste har ingen værdi, når fakta er godkendt. Plan: de ryddes
   ved lås, sammen med `memory_gaps`.
3. **Følger bogen:** cascade fra `books`. `follow_up_id` sættes til null,
   hvis et spørgsmål slettes.
4. **Tredjepart:** bogens svar sendes til Anthropic (Haiku), som de i
   forvejen gør til story bible. Nyt er tidspunktet: efter hvert svar i
   stedet for først ved "Gør klar til bogen". Ingen nye tredjeparter, og
   TypeSafe (Jev) får de samme svar til tjekket af spørgsmålene, også efter hvert svar. Databehandleraftalen med TypeSafe er i forvejen en forudsætning for rigtige brugere.
5. **Ved lås eller sletning:** se 2 og 3.

**Samtykke.** Behandlingen er dækket af samtykke 1 (`docs/DOMAIN.md`), på
samme måde som transskriptionen hos ElevenLabs, der også sker lige efter
hvert svar. Samtykke 1 har endnu ikke sit eget flueben på `/welcome`; det er
i forvejen en forudsætning for rigtige brugere og bliver ikke en del af denne
ændring. Antagelsen er, at det her kan bygges, før fluebenet er der, fordi
det ikke ændrer, hvad der skal til. Det skal Marc sige ja til.

## Faser

Hver fase kan sendes ud for sig. Fase 2 skal være ude, før fase 3 og 4.

| Fase | Indhold | Færdig, når |
| --- | --- | --- |
| 1. Flyt "Fortæl mere" | Kortet på emnesiden. Kun appen | Kortet står under titlen på mobil og øverst til højre på desktop, set i browseren i begge bredder |
| 2. Data | Migration 0036, skema, typer og kø i `shared`, række i `RETENTION.md` | SQL'en er vist og godkendt, migrationen er kørt, RLS er tjekket i databasen |
| 3. Worker | Prompt, trin, job, de to steder jobbet lægges i køen, eval-script | `eval:follow-ups` er kørt, og spørgsmålene er læst og fundet gode nok. Et svar lokalt giver tre rækker i tabellen |
| 4. Api | `followUps` i story, `followUpId` ved gem, `question` på svar, læringen uden opfølgningssvar | Testene nedenfor er grønne |
| 5. App | Opfølgning som overskrift, runde 2, slutskærmen, overblikket, listen og emnesiden | Hele vejen er gået igennem lokalt på mobil- og desktopbredde |
| 6. Pipeline | Spørgsmålet som kontekst, `story-bible` v3, Jev-tjekket | `eval:book` er kørt på et interview med opfølgningssvar, og fakta er læst igennem |
| 7. Docs | `STORY_FLOW.md` ("Interviewet", "Storyflowet", api-tabellen), `BOOK_PIPELINE.md` ("Svarene", modeltabellen), `RETENTION.md` | Docs siger det samme som koden. Issue #14 rettes af udvikleren |

Docs rettes i den fase, der ændrer det, de beskriver. Fase 7 er eftersynet.

## Tests

Efter reglen i `PROJECT.md`, én test pr. regel:

- `followUpOrder`: emnet med mindst fortalt kommer først (`shared`).
- Et svar med `followUpId` gør spørgsmålet `answered` og kan læses med
  spørgsmålets tekst i gennemgangen (api, mod PGlite som `interview.test.ts`).
- Et `followUpId` fra et andet emne afvises (api).
- Lyd fra et opfølgningssvar tæller ikke i valget af formulering (api, som
  `books.test.ts`).

Workeren har ingen testopsætning. Afløsningen af åbne spørgsmål og de tidlige
stop i jobbet tjekkes ved en kørsel lokalt, og spørgsmålenes kvalitet i eval.
Skærmene dækkes af typecheck, build og en gennemgang i browseren.

## Ikke med

- Opfølgning under selve svaret (live, SSE) og Jevs vurdering af, om et svar
  er konkret nok. Resten af #14.
- "Spring over", der gemmes, og nye spørgsmål på bestilling.
- Fortæl frit: "nyt spor" i "Luk hullerne".
- Spørgsmål fra spørgsmålsbanken (`questions`, `follow_ups`). Haiku skriver
  spørgsmålene ud fra svarene; banken kobles først på, når emner kan kobles
  til kategorier.
- Nye spørgsmål, når brugeren retter teksten i et svar.
- Et loft over antal runder pr. emne. Loftet pr. bog gælder.
