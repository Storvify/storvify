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
  → /welcome            navn og fødselsdag (kun første gang, påkrævet)
  → /books/create       opsætning: bogtype
  → /books/:id/story    storyflowet: "Din historie"
  → /books/:id/interview     interviewet i fuld skærm
       ?guide=1-3       mini-guiden som modal oven på (første gang, eller via ?-knappen)
```

- **`/welcome`** ligger i samme ramme som login (`AuthShell`), så den føles som
  sidste trin af tilmeldingen. Fornavnet er udfyldt fra Google eller Apple,
  hvis vi har det. Der er ingen vej udenom, kun "Log ud".
- **`RequireProfile`** står om alle sider bag login. Mangler navn eller
  fødselsdag (`isProfileComplete`), sendes brugeren til `/welcome`, uanset
  hvilken adresse der åbnes.
- **Opsætningen** er i fuld skærm uden header (designet "Storvify -
  Start/StoryFlow"). Den er ét view uden trin og fremskridt, kun med en
  tilbagepil til overblikket. Trin og fremskridt hører til interviewet.
  Spørgsmålet om oplæsning er fjernet: oplæsning med egen stemme er
  udgangspunktet, og samtykket til stemmekloning gives på stemmetrinnet senere.
- **"Ny bog"** i headeren og på overblikket går til `/books/create`.
- **`/books/:id/facts`** er trinnet `facts`: "Tjek navne, steder og årstal".
  Mens AI'en læser, står der "Vi læser dine svar", og siden spørger igen hvert
  3. sekund. Derefter retter og godkender brugeren. Knappen "Gør klar til
  bogen" erstatter "Fortsæt" i storyflowet, når alle emner er fortalt, og
  står på minder-siden, når minimum er nået.
- **`/books/:id/outline`** er trinnet `outline`: "Vælg bogens form". Det
  starter af sig selv, når fakta er godkendt. Mens AI'en foreslår, står der
  "Vi finder bogens form". Brugeren vælger ét af 2-3 forslag.
- **`/books/:id`** er indgangen til en bog. Den sender til siden for bogens
  aktuelle trin (`apps/app/src/lib/stages.ts`). Biblioteket, opsætningen,
  storyflowet og interviewet sender dertil, når man står det forkerte sted.
  Kender appen ikke trinnet, beder den om en opdatering.
- **Storyflowet** (`/books/:id/story`, designet "Din historie") viser
  bogtypen, hvor mange emner der er fortalt, antal svar og emnelisten fra
  skabelonen (`GET /books/:id/story`). Bogens rejse tegnes fra `book.flow`. Indtil interviewet bygges, er alle emner
  `todo`. En bog åbnes altid det rigtige sted: opsætningen, hvis den ikke er
  færdig, ellers storyflowet.

- **Mini-guiden** åbner oven på interviewet, første gang man skal fortælle med
  stemmen (bogen har endnu ingen svar). Den er en modal i tre trin (sådan
  fortæller du, gør dig klar, tag den tid du har brug for): i midten på desktop, som et ark fra
  bunden på mobil. Trinnet står i URL'en (`?guide=1-3`), så den holder ved en
  genindlæsning. "Spring over", "Start interviewet" og luk lukker den og
  gemmer i `localStorage`, at den er set, så den ikke åbner af sig selv igen på
  den enhed. Hjælpeknappen (?) øverst til højre i interviewet åbner den igen.
- **Interviewet** er i fuld skærm uden header ligesom opsætningen: ét emne ad
  gangen, spørgsmålet stort, en stor optageknap fast nederst og "Skriv i
  stedet" som andet valg. "Gem og luk" går tilbage til storyflowet. Lyden
  bliver i browseren, til brugeren trykker "Gem svar", så "Optag igen" sender
  intet. "Gem svar" gemmer lyden eller teksten og går videre til næste emne.
  Under optagelsen viser bunden, på samme cremefarvede baggrund, tid,
  stopknap og en bølge i bordeaux og koral, der følger stemmen (Web Audio `AnalyserNode` på samme mikrofon).
  Optagelsen stopper af sig selv efter 10 minutter. Spørgsmålet er indtil
  videre "Fortæl om <emne>", og et emne er klaret, når det har ét svar.
  Under spørgsmålet står emnets 2-3 ledende spørgsmål fra skabelonen
  (`prompts` i `packages/prompts/src/templates`) som en tjekliste, så man kan
  tale længere i ét svar uden at gå i stå. Brugeren sætter selv flueben, og de
  gemmes ikke. Senere kan Jev sætte dem ud fra transskriptionen.

### Hvornår bogen oprettes

Bogen oprettes, når første trin (bogtype) er klaret, ikke når flowet åbnes.
Ellers ville hvert klik på "Ny bog" efterlade en tom bog. Derefter står bogens
id og trinnet i URL'en, så flowet kan genoptages fra overblikket ("Fortsæt
hvor du slap").

Bogtypen vælges blandt fire kort (`BookTemplateIdSchema` i `@storvify/shared`).
De tre første er guidede (interview med faste emner), den fjerde er fri:

- `one-chapter` (standard): "Ét kapitel af livet". Én periode eller én
  historie fortalt godt, det der passer til grundproduktet på 10 sider. Første
  emne vælger selv perioden.
- `life-story`: hele livet. Bliver først godt med flere sider.
- `legacy`: det, man vil give videre, til de næste generationer.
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

Bogtypen kan ikke skiftes, når den er valgt, for så er opsætningen færdig.

### Data

| Hvor | Felt | Betydning |
| --- | --- | --- |
| `profiles` | `name`, `birth_date` | Udfyldes på `/welcome`. Mindst `MIN_AGE` (13) år |
| `books` | `template`, `title` | Sættes ud fra bogtypen |
| `book_setup_steps` | `answers`, `completed_at` | Én række pr. bog og trin. Svarene gives til AI'en, når bogen skrives |
| `book_access` | række med `role = creator` | Oprettes sammen med bogen. Styrer hvem der ser den |

**Svar pr. trin.** Hvert trin har sit eget zod-skema i `SetupAnswersSchema`
(`@storvify/shared`), og api'en validerer svaret, før det gemmes som jsonb.
Et nyt trin kræver derfor kun et nyt skema og en værdi i `SetupStepSchema`,
ikke en ny kolonne (check-constrainten på `step` skal dog udvides).

| Trin | Svar |
| --- | --- |
| `type` | `{ templateId }` |

`voice` (`{ readAloud }`) er udgået. Gamle rækker ligger der stadig, og
check-constrainten tillader dem, indtil de fjernes sammen i en senere migration.

**Check og genoptagelse.** `completed_at` er markeringen af, at et trin er
klaret. Næste trin er det første i `SETUP_STEPS` uden `completed_at`
(`nextSetupStep`), og det sendes med hver bog som `setupStep`. Overblikkets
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
| `POST /books` | Opretter bogen med første trin klaret |
| `GET /books/:id/setup` | Svarene fra de klarede trin |
| `GET /books/:id/story` | Emnerne fra skabelonen med status og antal svar |
| `POST /books/:id/setup` | Gemmer et trins svar og markerer det klaret. Kan gemme et nået trin igen, ikke springe frem |
| `GET`, `POST /books/:id/facts` | Bogens story bible, og start af udtrækket. Se `docs/BOOK_PIPELINE.md`, fase 2 |
| `GET /books/:id/memories` | Minderne i Fortæl frit med taletid og minimum |
| `GET`, `POST /books/:id/outline`, `POST …/choose` | Dispositionens forslag, nyt forsøg og brugerens valg. Se `docs/BOOK_PIPELINE.md`, fase 3 |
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
- Den går aldrig baglæns og bliver først 100, når bogen er klar.

Trinene, deres vægte og hvis tur det er står i `STAGES` i
`packages/shared/src/flow.ts`, og `bookProgress` udregner procenten ud fra
vægtene i bogens flow (`resolveFlow`). Opsætningen vejer 5 %. Når den er
færdig, skifter `stage` til `interview` eller `memories`. Interviewet måles
ikke endnu, så der er **5 % loftet**. Minderne i Fortæl frit måles i
fortalte minutter op til minimum (se **Fortæl frit**).

## Plan (udkast)

Rækkefølge og vægte er et første bud og skal justeres, når trinene bygges.

| Trin | Statusser | Vægt | Hvis tur | Måles inde i trinnet |
| --- | --- | --- | --- | --- |
| Opsætning | `draft` | 5 % | Din | |
| Mini-guide | | 0 % | Din | |
| Interview | `interviewing` | 45 % | Din | `completeness` (andel dækkede emner) |
| Fakta | `facts_review` | 5 % | Din | |
| Disposition | `outline_review` | 5 % | Din | |
| Bogen bliver til | `writing` | 15 % | Vores | Kapitler skrevet |
| Gennemlæsning | `text_review` | 15 % | Din | |
| Stemme | `voice_setup`, `voicing` | 10 % | Begge | Kapitler indtalt |
| Klar | `ready` | = 100 % | | |

- **Mini-guide i stedet for smagsprøve.** Guiden er bygget (se **Forløb**).
  Smagsprøven fra `docs/DOMAIN.md` er ikke en del af flowet nu. Hvordan og om
  den kommer tilbage, er ikke afklaret.
- **Statusserne** i `packages/shared/src/status.ts` er stadig stilladset
  (`draft, interviewing, writing, ...`). De skiftes til målflowet, når de
  enkelte trin bygges. Check-constrainten udvides først og strammes i en
  senere migration.
- **Gavemodtagere** har en betalt bog og springer de trin over, der ikke gælder
  dem. Procenten starter så højere.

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
  optageknap og "Skriv i stedet" som i interviewet. Uden minder vises tre
  forslag fra Notion-listen, hvis man går i stå.
- **Et minde** er en `interview_messages`-række uden emne (`topic_key` er
  null, migration 0013). Det gemmes med de samme kald som interviewets svar
  uden `topicKey`, så upload og Scribe-transskription genbruges uændret.
  Api'en afviser et emne på en fri bog og kræver et på en guidet.
- **`GET /books/:id/memories`** giver minderne, samlet taletid og minimum.
- **Minimum** er 45 minutter for alle (`FREE_TALK_MINIMUM_MINUTES`), fra
  regnestykket for 10 sider. Taletiden måles i ord (130 ord/min,
  `memoryMinutes`), så pauser ikke tæller. Indtil lyden er transskriberet,
  tæller dens længde. Når minimum er nået, står der, at der er nok til bogen.
  `POST /books/:id/write` afviser en fri bog under minimum (409). Over
  minimum svarer den 501, fordi skrivningen af en fri bog (AI'en finder
  kapitlerne i minderne) ikke er bygget endnu.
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
- **Luk hullerne.** Når minimum er nået, stiller AI'en 3-5 korte spørgsmål om
  det, der mangler, før bogen skrives. Så bliver fri tale aldrig et interview,
  men bogen hænger sammen.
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
- Hvor i flowet hører betaling hjemme, når smagsprøven ikke er der?
