# Stemmeprøven klippes ud af interviewet (#18)

Spec, 14. nov. 2026. Bygger på "Stemmen" og "Rå lyd" i `docs/DOMAIN.md`,
"Oplæsning" i `docs/BOOK_PIPELINE.md` og "Samtykke" i `docs/STORY_FLOW.md`.

## Mål

Brugeren skal ikke indtale en ekstra prøve for at få bogen læst op med sin
egen stemme. Har brugeren givet samtykke 2, klipper workeren 1-2 minutter ud
af interviewets lydsvar og gemmer dem som stemmeprøve. Teaseren og senere hele
bogen klones fra den prøve, præcis som i dag. Den guidede optagelse bliver
reservevejen.

## Beslutninger

| Spørgsmål | Valg |
| --- | --- |
| Hvornår spørges første gang? | På interviewsiden, lige før mini-guiden, når kontoen ikke har samtykke 2 og bogen ingen svar har |
| Hvornår spørges anden gang? | På "Din stemme" (trinnet `voice`), som i dag |
| Et ja | Gemmes på kontoen (`voices`). Der spørges aldrig igen |
| Et nej | Gemmes ikke. Spørgsmålet kommer igen før næste bogs første interview og på "Din stemme" |
| Nej to gange | Som i dag: `read_aloud = text`, og smagsprøven kan læses op af Ida eller Mads. At ombestemme sig senere under bogens indstillinger er ikke med her |
| Sent ja (på "Din stemme") | Er der nok lydsvar tilbage (under 7 dage gamle), klippes prøven ud. Ellers laves den guidede optagelse |
| Hvilken lyd | De længste lydsvar fra alle brugerens (ikke slettede) bøger, indtil der er 120 sekunder |
| Hvornår klippes der | Under interviewet først ved 120 sekunders lyd, så prøven ikke låses fast på de første svar (rettet 14. nov.: før 30 sekunder). På "Din stemme" det, der er tilbage, hvis det er mindst `MIN_VOICE_SAMPLE_SECONDS` (30) |
| Værktøj | ffmpeg i workeren: samler, skærer til 120 sekunder og normaliserer lydstyrken |
| Rå lyd | Med en prøve: transskriberet lyd slettes straks. Uden en prøve: ligger til 7-dages-oprydningen, så et sent ja kan bruge den |
| Kvalitet | Intet tjek af støj eller niveau endnu. Kan brugeren ikke lide klonen, er den guidede optagelse vejen |

Et nej bliver ikke gemt, fordi spørgsmålet alligevel kommer igen. Så er der
intet at rydde op i, og intet at vise i indstillingerne.

## Brugerens vej

```
/books/:id/interview, første gang (ingen svar, intet samtykke)
  → "Skal bogen læses op med din stemme?"   Ja / Nej tak
  → mini-guiden (?guide=1-3), som i dag
  → interviewet
       hvert lydsvar transskriberes; har brugeren samtykke og ingen prøve,
       og er der 120 sekunders lyd, starter udklipsjobbet
  → ... → "Din stemme"
       samtykke + prøve:      vælg egen stemme, intet flueben
       samtykke, ingen prøve: klip det, der er tilbage (mindst 30 sek.);
                              ellers guidet optagelse uden flueben
       intet samtykke:        som i dag. Et ja klipper prøven ud, hvis der
                              er lyd nok tilbage; ellers guidet optagelse
```

## App (`apps/app`)

**Spørgsmålet før mini-guiden.** En skærm på `/books/:id/interview`, i samme
modal som mini-guiden og før dens første trin. Den vises, når
`GET /books/:id/voice` siger `consented: false`, og bogen ingen svar har. Det
er uafhængigt af mini-guiden: har brugeren set guiden før (`guideSeen`),
åbner modalen kun med spørgsmålet. Svaret huskes pr. bog på enheden
(localStorage, som `guideSeen`), så spørgsmålet ikke kommer igen ved en
genindlæsning. Et nej eller et klik på luk går videre til mini-guiden, hvis
den skal vises. Åbnes mini-guiden igen med ?-knappen, vises spørgsmålet ikke.

Indholdet er værdien med egne ord ("Dine børnebørn kan høre bogen læst op med
din stemme"), og to lige tydelige knapper: "Ja, brug min stemme" og "Nej tak".
Reglerne i `docs/STORY_FLOW.md` ("Samtykke") gælder: intet flueben på forhånd,
ingen dårlig samvittighed, og nej-knappen er ikke svagere. Der er ingen "Hør et
eksempel", fordi vi ikke har en demo-fil. Teksterne ligger i `da.json` og
`en.json`, og en jurist skal læse dem, før de går live.

**"Din stemme" (`/books/:id/voice`)** viser én af tre tilstande ud fra
`GET /books/:id/voice`:

- **Samtykke og prøve:** "Din stemme er klar". Knappen "Brug min stemme" kalder
  `POST /books/:id/voice/own`. "Kun tekst" er der stadig.
- **Samtykke, ingen prøve:** tilbuddet uden fluebenet. Knappen kalder
  `POST /books/:id/voice/consent`, så den lyd, der er tilbage, klippes ud;
  ellers den guidede optagelse. Er `extracting` sand, vises "Vi gør din stemme
  klar", og siden spørger igen hvert 3. sekund, som de andre ventesider.
- **Intet samtykke:** som i dag. Når fluebenet sættes, kaldes
  `POST /books/:id/voice/consent`. Starter det et udklip (`extracting`),
  venter siden. Ellers fortsætter den til den guidede optagelse.

## API (`apps/api`)

`BookVoice` (`packages/shared/src/voice.ts`) får to felter:

```ts
consented: boolean;   // kontoen har samtykke 2
extracting: boolean;  // et udklipsjob venter eller kører for brugeren
```

`extracting` læses fra BullMQ-jobbet med det faste id `voice-sample-{userId}`
(`waiting`, `delayed` eller `active`). Der kommer ingen ny kolonne.

Nye endpoints i `VoiceController`:

| Endpoint | Gør |
| --- | --- |
| `POST /books/:id/voice/consent` `{ consentVersion }` | Gemmer samtykke 2 i `voices` (`consent_at`, `consent_version`, `sample_path` null). Gør intet, hvis samtykket findes. Lægger et udklipsjob i køen, hvis der er nok lyd. Kræver ikke trinnet `voice`, så det kan kaldes før mini-guiden |
| `POST /books/:id/voice/own` | Kun i trinnet `voice` og kun med en prøve. Sætter `read_aloud = voice` og går videre som `saveSample` |

`saveSample` (den guidede optagelse) er uændret, bortset fra at den også kan
bruges, når samtykket allerede findes. Den gemmer så samtykket igen med den
nye version.

"Nok lyd" er samme regel i api og worker og ligger i `packages/shared`
(`pickSampleAnswers(answers, minSeconds)`): summen af lydsvarene, der ikke er
slettet, er mindst `minSeconds`. Endpointet bruger 30 sekunder i trinnet
`voice` og ellers 120.

## Worker (`apps/worker`)

**Ny kø `voice-sample`** med jobbet `{ userId, full }` og id'et `voice-sample-{userId}`.
`full` betyder: vent på 120 sekunders lyd (under interviewet). Uden `full`
klippes det, der er, fra 30 sekunder. Det faste id giver højst ét job pr.
bruger. Jobbet lægges i køen to steder:

1. `POST /books/:id/voice/consent`, når der er nok lyd (`full`, undtagen i
   trinnet `voice`).
2. Transskriptionsjobbet (altid `full`), når et svar er transskriberet, og
   bogens skaber har samtykke og ingen prøve. Jobbet tjekker selv mængden.

**Jobbet:**

1. Stop, hvis brugeren ikke har samtykke, eller allerede har en prøve.
2. Hent brugerens lydsvar fra alle deres bøger (`books.creator_id`), hvor
   `audio_path` er sat, og `audio_deleted_at` er null. Sorter efter
   `audio_duration_ms`, længst først.
3. Vælg svar, indtil summen når 120 sekunder (`VOICE_SAMPLE_TARGET_SECONDS`).
   Er summen under 120 sekunder med `full`, eller under 30 uden, stop uden
   fejl.
4. Hent filerne til en midlertidig mappe og kør ffmpeg: `concat`-filteret
   (svarene kan være webm, m4a og ogg), `atrim` til 120 sekunder og `loudnorm`.
   Resultatet er én mp3.
5. Upload til `voice-samples` som `{userId}/{uuid}.mp3`, og sæt
   `voices.sample_path` og `sample_duration_ms`. Den midlertidige mappe slettes
   i en `finally`.
6. Slet den rå lyd for alle brugerens transskriberede svar (`content` er sat)
   fra bucket'en `audio`, og sæt `audio_deleted_at`. Svar, der ikke er
   transskriberet endnu, bliver liggende.

**Transskriptionsjobbet** sletter fremover den rå lyd lige efter
transskriptionen, hvis bogens skaber allerede har en prøve.

Fejler ffmpeg eller uploadet, prøver BullMQ igen som de andre job. Fejler det
endeligt, er der ingen prøve, og brugeren får den guidede optagelse på "Din
stemme". Logs indeholder kun id'er og tal.

**Docker og lokalt.** Workerens `Dockerfile` får `RUN apk add --no-cache ffmpeg`
i runtime-trinnet. Lokalt skal ffmpeg installeres (`brew install ffmpeg`).
`docs/DEPLOYMENT.md` nævner begge dele.

## Data og levetid

Der kommer ingen nye tabeller eller kolonner. Det, der ændres:

| Data | Før | Efter |
| --- | --- | --- |
| Stemmeprøve | Kun fra den guidede optagelse | Klippet ud af lydsvarene (højst 120 sekunder), eller fra den guidede optagelse |
| Rå lyd | Højst 7 dage | Slettes straks, når den er transskriberet, og brugeren har en prøve. Ellers højst 7 dage |
| Til ElevenLabs | Den guidede optagelse | Kun prøven på højst 120 sekunder, aldrig hele svar. Klonen lever stadig kun i lydjobbet |

Svarene på de fem spørgsmål i `docs/RETENTION.md`: formålet er en klon til
oplæsning; prøven lever som i dag og følger brugeren (cascade med kontoen);
ElevenLabs får kun prøven, når der laves lyd; når teksten låses, eller bogen
slettes, ændres intet ved prøven, fordi den hører til brugeren.

## Docs, der rettes i samme ændring

- `docs/STORY_FLOW.md`, "Samtykke": samtykke 2 spørges også om før
  mini-guiden (skærm 3), og reglen "spørge om stemmen andre steder end på
  skærm 5 og 6" bliver til "skærm 3 og 6". Kortet midt i interviewet (skærm 5)
  udgår. "Din stemme" beskrives med de tre tilstande.
- `docs/DOMAIN.md`, "Rå lyd" og "Stemmen": hvornår lyden slettes, og at et nej
  ikke længere sletter den straks.
- `docs/BOOK_PIPELINE.md`: udklippet under "Svarene" og "Oplæsning", og at
  trin 1's sletning af rå lyd er bygget.
- `docs/RETENTION.md`: rækkerne for rå lyd og stemmeprøve.
- `docs/DEPLOYMENT.md`: ffmpeg i workeren og lokalt.

Issue #18 er forældet (det siger, at `voice_id` gemmes, og at vi ingen prøve
gemmer). Det rettes af udvikleren.

## Tests

Efter reglen i `PROJECT.md`, én test pr. regel:

- Valget af svar: de længste først, indtil 120 sekunder.
- Under 30 sekunder lyd giver intet valg.
- Med 120 sekunder som minimum giver 90 sekunders lyd intet valg.

Alle tre er en ren funktion i `packages/shared`. Workeren har ingen testopsætning,
så reglen om, at et job uden samtykke ikke klipper noget, er en tidlig
`return` i jobbet og tjekkes ved kørslen lokalt. ffmpeg-kaldet, endpoints og
UI dækkes af typecheck og build og af en kørsel lokalt med en rigtig optagelse.

## Ikke med

- Tjek af støj og lydniveau.
- Testsætningen, hvor brugeren hører klonen og godkender den.
- At ombestemme sig senere under bogens indstillinger.
- Loftet over lydkøen og oprydningsjobbet for kloner hos ElevenLabs.
- Sletning af stemmeprøven efter 30 dage uden køb.
