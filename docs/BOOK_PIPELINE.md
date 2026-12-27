# Bogkonstruktion

Hvordan en bog bygges, fra brugerens svar (mest lyd) til færdig, låst tekst.
Forslag, ikke bygget endnu. Udspringer af issue #2, #14, #16 og #17.

## Modeller

| Værktøj | Bruges til | Pris |
| --- | --- | --- |
| Claude Opus 5.5 (`claude-opus-5-5`) | Story bible, disposition, kapitler, omskrivninger, gennemlæsning | $4 ind / $20 ud pr. mio. tokens, cached input $0,20 |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | Små tekstopgaver: opfølgende spørgsmål i interviewet og til hullerne i Fortæl frit | $0,10 ind / $0,50 ud pr. mio. tokens |
| Jev (TypeSafe, `@typesafe-ai/sdk`) | Beslutninger: vælger, scorer, tjekker | $0,042 pr. mio. input-tokens, output gratis |
| ElevenLabs Scribe | Tale til tekst | ca. $0,29 pr. time lyd (inkl. 30 % for `no_verbatim`) |
| ElevenLabs Instant Voice Cloning + TTS | Oplæsning med brugerens stemme, med timestamps | pr. tegn, ca. $3-4 pr. 10-siders bog |

Claude kaldes med Anthropics officielle SDK (`@anthropic-ai/sdk`) i workeren,
med structured output i zod (`betaZodOutputFormat`) og server-side fallback
(`fallbacks: "default"`), så en afvisning kører på en anden model i samme kald. Budget ca.
40 kr. pr. bog, hvor lyd er 70-75 %. Hårdt loft pr. bog i `ai_usage` (fx $15):
stop AI-kald og giv besked.

**Regel:** skal der træffes en beslutning (vælg, vurder, tjek), bruges Jev.
Skal der skrives ny tekst, bruges Haiku eller Opus. Koden styrer flowet, Jev
leverer dømmekraften.

## Grundregler for Jev

- Jev får kun korte, lukkede spørgsmål: et valg fra en fast liste, ja/nej eller
  en score på et kort stykke tekst.
- Helhedsvurderinger (er interviewet færdigt, er dispositionen god) deles op i
  mange små Jev-spørgsmål, som koden lægger sammen. Eller de gives til
  brugeren eller Opus.
- Hvert Jev-svar har en sandsynlighed. Under en tærskel: fald tilbage til
  Haiku/Opus eller spørg brugeren. Aldrig gæt.
- Hvert kald logges i `ai_usage` med trin, model, tokens og sandsynlighed.
- **Sporbarhed hele vejen:** hvert faktum peger på det svar, det kom fra, og
  hvert afsnit i bogen peger på de fakta, det bygger på. Det er det, der gør
  faktatjek med Jev muligt.

## Overblik

| Fase | Hvad sker der | Hvem | Kører i |
| --- | --- | --- | --- |
| 1. Indsamling | Spørgsmål, svar på lyd, transskription | Jev + Haiku + Scribe | api |
| 2. Fakta | Story bible med kilder, brugeren godkender | Opus + Jev + bruger | worker |
| 3. Disposition | Ét forslag i brugerens emnerækkefølge | Opus + kode | worker |
| 4. Skrivning | Kapitel for kapitel med kildehenvisninger | Opus | worker |
| 5. Kontrol | Faktatjek pr. påstand, ret kun det der fejler | Jev + Opus | worker |
| 6. Sammenhæng og lås | Hele bogen læses igennem og låses før lyd | Opus | worker |

Hver fase i worker er et BullMQ-job, idempotent og genstartbart.

## Smagsprøve

Regler og grænser står i `docs/DOMAIN.md`. Smagsprøven kører de samme faser i
lille skala, med samme modeller og prompts:

1. **Indsamling** som fase 1, men dækningskortet har kun ét emne. Blokken er
   færdig, når emnet er dækket, eller når loftet over svar eller minutter er
   nået.
2. **Lille story bible** som fase 2, men kun over blokkens svar. Brugeren
   godkender navne og årstal som normalt.
3. **Ingen disposition.** Kapitel 1 handler om blokkens emne.
4. **Kapitel 1** som fase 4 og 5.
5. **Stemmeteaser:** når blokken har nok god lyd, og brugeren har givet
   samtykke til stemmekloning, klippes de bedste 1-2 minutter af lydsvarene ud
   som stemmeprøve og gemmes hos os. Teaseren (kapitlets første 500-1000
   tegn) laves i et lydjob med en midlertidig klon (se **Oplæsning**) og er
   samtidig testen af klonen: lyder den ikke som brugeren, indtaler de igen
   ("Lyder det ikke som dig? Indtal igen"), og teaseren laves om med den nye
   prøve. Er lyden ikke god nok (kvalitetstjekket under "Svarene"), siger
   brugeren nej, eller kan de ikke lide klonen, bruges den korte guidede
   optagelse. Derefter slettes den rå lyd
   (`docs/DOMAIN.md`, "Rå lyd").

Efter betaling fortsætter interviewet med de resterende emner. Den fulde story
bible bygges ovenpå den lille, så intet udtrækkes to gange. Stemmeprøven fra
smagsprøven genbruges til hele bogen. Gavemodtagere har ingen smagsprøve; for
dem laves stemmeprøven på samme måde, så snart interviewet har nok god lyd.

Overslag pr. smagsprøve:

| Trin | Pris |
| --- | --- |
| Scribe, Haiku og Jev i interviewet | ca. $0,10 |
| Lille story bible og kapitel 1 (Opus) | ca. $0,15-0,25 |
| Faktatjek (Jev) | ca. $0 |
| Stemmeteaser (ElevenLabs) | ca. $0,30-0,50 |
| **I alt** | **ca. $0,60-0,85** |

Trinnene logges i `ai_usage` med et `preview_`-præfiks, så prisen pr.
smagsprøve og konverteringsraten kan følges.

## Næste skridt (besluttet 7. nov. 2026)

Fase 1-4 er bygget, men intet AI-kald er kørt mod den rigtige API endnu.
Derfor bygges der ikke mere pipeline, før vi har set en bog. Rækkefølgen:

1. ✅ **Loft pr. bog.** Bygget: før hvert AI-kald i workeren summeres
   `ai_usage` for bogen (`bookAiHooks` i `apps/worker/src/ai/budget.ts`).
   Over $15 (`AI_BUDGET_PER_BOOK_USD` i `packages/shared/src/costs.ts`) stopper jobbet uden nye forsøg
   (`UnrecoverableError`), trinnet får status `failed` med grunden, og
   workeren logger en fejl. Det kald, der krydser loftet, sender også en mail
   til `support@storvify.com` med bog, trin og beløb, så beskeden kommer én
   gang pr. bog (`sendMail` i `apps/worker/src/mail/mail.ts`, Brevos HTTP-API
   med `BREVO_API_KEY`).
2. ✅ **Eval-script.** Bygget: `pnpm -F @storvify/worker eval:book
   [interview.json] [forslag-nr]` kører fakta, disposition, skrivebrief,
   kapitler og kodetjek på et interview fra en fil, mod den rigtige API, uden
   database og kø, og skriver bogen, fakta, dispositionerne, briefen, fundene
   og prisen pr. kald til `eval-output/` (ikke i git). Standard er det
   opdigtede interview i `apps/worker/src/eval/interview-da.json` (Inge,
   bageriet i Vejle 1964-1970, ingen rigtige personer). Det er kun 814 ord
   (14 % af en fuld bog), så bogen bliver kort og gentager sig.
   `interview-long-da.json` er samme historie i den længde, en rigtig bog
   har (ca. 4.300 ord i 30 svar, 73 % fuld, nogle svar på opfølgende
   spørgsmål), og er den, bogens kvalitet skal måles på. Stopper ved $10.
   Kører gennem `varlock run`, så Infisical-nøglerne skal være sat op
   lokalt. AI-trinene ligger i `apps/worker/src/ai/steps.ts`, og workeren og
   scriptet bruger de samme funktioner, så det, der måles, er det, der kører.
   Det er grundlaget for dansk-testen af Jev og kvalitetsmålingen under "Før
   vi stoler på det: eval".
3. **Vi læser bogen.** Derefter besluttes, om prompterne eller interviewet
   skal forbedres først.
4. **Opfølgning i interviewet (#14).** Første del er bygget som en runde 2
   efter svarene (se "Opfølgende spørgsmål" under "Svarene"); opfølgning
   under selve svaret mangler. AI'en kan ikke skrive det, der ikke er
   fortalt. Opfølgningsstigen (Haiku stiller "hvem var der?", "hvad kunne du
   lugte?", Jev eller Haiku vurderer, om svaret er konkret nok) giver
   formentlig mere kvalitet pr. krone end Jev og kvalitetsdommeren. Se
   "Svarene" og "Opfølgningsstigen" i Notion.
5. ✅ **Besked, når bogen er klar.** Fakta, disposition og skrivning tager
   10-20 minutter. Brugeren får én mail (Brevo, på dansk og engelsk), når
   bogen er skrevet og klar til at blive læst. Fakta og disposition sender
   ingen mail (besluttet 12. nov. 2026).
   Bygget: `sendBookMail` i `apps/worker/src/mail/book-mail.ts`, teksterne i
   `apps/worker/src/mail/i18n`. Kun skiftet til `written` sender, så et job,
   der kører igen, ikke giver to mails. Brugeren får også en mail, når
   bogen er læst op og helt færdig (`ready`, besluttet 23. nov. 2026):
   oplæsningen tager 10-30 minutter, og de fleste lukker appen imens. Den
   sendes fra `BookVoicing` af den kørsel, der læste kapitler op. En fejl
   logges og stopper ikke bogen. Api'en (svar fra admin, invitationer) og
   workeren sender med den samme `sendBrevoMail` i `@storvify/shared`;
   `sendMail` i workeren og `BrevoService` i api'en logger kun fejlen.
6. ✅ **Fase 5b-d og 6:** faktatjek, kvalitetsdom, rettelser og
   helhedslæsning, som beskrevet nedenfor. Bygget, men ikke kørt mod den
   rigtige API endnu.
7. **Data og levetid hele vejen:** hvert skridt svarer på spørgsmålene i
   `docs/RETENTION.md` for det data, det gemmer, og ser listen over udfasning
   igennem.

Det, der ikke ændres: fakta før skrivning (det gør faktatjek muligt),
kapitel for kapitel med fuld kontekst, og en dommer i et nyt kald.

## 1. Indsamling

### Spørgsmålsbanken

Spørgsmålene ligger i `questions` og opfølgningerne i `follow_ups`. Første
version kom fra Notion-siden "Spørgsmål og interview" (`source = 'notion-v1'`).
Nu rettes banken i admin under "Spørgsmålsbank" (`/admin/questions` i api'en),
og Notion er ikke længere kilden.

- Hvert spørgsmål har en **kategori** (livsområde, fx barndom eller arbejde), en
  **type** (hvad det skal få frem, fx episode eller sanser) og en
  **fortæller** (`self`, `other` eller `both`). Listerne står i
  `packages/shared/src/question.ts`.
- Variablerne `{navn}`, `{sted}`, `{modtager}` og `{år}` udfyldes af
  interviewet. Api'en afviser andre.
- Spørgsmål arkiveres i stedet for at blive slettet, fordi interviews senere
  peger på dem.
- Opfølgningerne har et trin på opfølgningsstigen (1 konkret, 2 hvem, 3 sanser,
  4 tanker, 5 betydning).
- **Sprog:** spørgsmålene er de samme på alle sprog. Den danske tekst på rækken
  er kilden, og oversættelserne ligger i `question_translations` og
  `follow_up_translations`, én række pr. sprog. DeepL laver et udkast
  (`machine`), når et spørgsmål oprettes eller rettes, og en rettelse i admin
  gemmes som `reviewed`. `source_text` er kilden, som den så ud ved
  oversættelsen; afviger den, er oversættelsen forældet. Gennemlæste tekster
  overskrives aldrig automatisk.
- Variablerne pakkes i et mærke, som DeepL lader stå, og api'en gemmer kun en
  oversættelse med præcis de samme variabler som kilden.
- DeepL bruges kun til vores egne tekster. På Developer-planen må DeepL gemme
  det, der sendes, så brugernes indhold må aldrig sendes dertil. Det kræver en
  betalt plan med databehandleraftale.

Hvordan interviewet vælger fra banken ud over de sekundære spørgsmål
(skabelonens fordeling af typer, længdeprofil, valgfri "svære tider"), er
ikke bygget endnu.

Emnernes hovedspørgsmål og ledetråde kommer ikke fra banken. De står på
emnet i skabelonen (`questions` og `prompts`, dansk og engelsk). Fra version 2
deler "Ét kapitel af livet" og "Livshistorie" ét emnekatalog
(`packages/prompts/src/templates/topics.ts`). Hvert emne har tre
hovedspørgsmål, der stilles i rækkefølge og fylder interviewets tre trin
(`TOPIC_QUESTIONS`); de dækker hver sin side af emnet, så kapitlet får bredde.
Hvert hovedspørgsmål siger selv, hvilken tid det handler om, så intet
spørgsmål peger tilbage på et tidligere svar. Det første har som regel flere
formuleringer; det andet og tredje har indtil videre én hver. Et åbent første
spørgsmål ("Hvad husker du bedst …", "Hvordan var det at …") fanger det, de to
næste spørger om, så emnet føles som det samme spørgsmål tre gange. Derfor
spørger det første til noget bestemt (26. nov. 2026: barndom, skole, teenager
og hjemmefra fik det åbne fjernet, og barndommens andet blev "pligter" i
stedet for "en almindelig dag"). "Livshistorie" fra version 3 har i stedet
ét åbent hovedspørgsmål pr. emne og en idéliste, og AI'ens opfølgende
spørgsmål fylder de to sidste trin (30. nov. 2026, `docs/STORY_FLOW.md`,
"Åbne emner"); det åbne spørgsmål kan ikke fange de næste, når der ikke er
flere faste. Fra version 4 har hvert emne tre brede hovedspørgsmål med hver
tre idéer (`templates/topics-broad.ts`, `docs/STORY_FLOW.md`, "Brede
emner"); de deler emnet op efter tid eller side, så det første ikke fanger
de to næste. En bog fra version 4 kan skifte mellem de brede og de åbne
emner, emne for emne (`docs/STORY_FLOW.md`, "To måder at fortælle på"):
`bookTopics` giver hvert emne fra det katalog, emnet fortælles efter, så
`loadBook` i workeren ser de spørgsmål og den minutgrænse, emnet faktisk
har. I
`book_prompt_choices` har det første hovedspørgsmål plads 0 og ledetrådene
pladserne efter; det andet og tredje har -1 og -2 (`promptSlot` i
`packages/shared/src/prompt-choice.ts`), så tabellens nøgle ikke skulle
ændres. Et svar gemmes med hovedspørgsmålets nummer
(`interview_messages.question_index`, 0 er det første; null for et
opfølgende spørgsmål og for svar fra før, der hører til det første). Når
bogen skrives, står hvert svar med det spørgsmål, det svarer på
(`loadAnswers` i `apps/worker/src/ai/book-context.ts`). I kataloget har hver
formulering af et hovedspørgsmål sine egne ledetråde (`prompts` på formuleringen), som
erstatter emnets, så hjælpen passer til det spørgsmål, der bliver stillet, og
skifter med, når brugeren bytter spørgsmål.

Alle formuleringer af et hovedspørgsmål skal kunne besvares med samme slags
svar og passe under emnets titel, for kapitlet bygges ud fra emnet. Kun ordene
og vinklen må skifte; ledetrådene må skifte frit. En formulering, der fjernes,
får en ny nøgle i stedet for ny tekst, så det, der er lært om den gamle, ikke
tæller for den nye. Har en bog et gemt valg, der ikke længere findes eller
passer til alderen, vælger api'en en ny og gemmer den.

En ledetråd kan have flere formuleringer, hver med de **livsfaser**, den passer
til. Livsfasen kommer fra fødselsdagen på profilen (`lifeStage` i
`packages/shared/src/profile.ts`): under 30 år, 30-64 år og fra 65 år. Så bliver
kun de ældste spurgt om deres børnebørn, og yngre får "Hvad arbejder du med" i
nutid. Api'en vælger formuleringen i `getStory`, og appen får bare teksten.
Alderen er brugerens egen, så det passer kun, så længe bogen handler om
fortælleren selv.

Passer flere formuleringer til livsfasen, vælger api'en mellem dem og lærer af
svarene (`choosePrompt` i `packages/shared/src/prompt-choice.ts`). Det gælder
de fleste hovedspørgsmål i kataloget:

- Valget gemmes i `book_prompt_choices`, første gang emnerne hentes, så bogen
  beholder sin formulering.
- En formulering, der er vist til færre end 5 bøger i livsfasen, vælges først.
- Ellers vælges den, hvor der er fortalt længst til spørgsmålet pr. bog, og i
  20 % af tilfældene en af de andre, så de bliver ved med at blive prøvet.
- Målet er lydens længde (`audio_duration_ms`) i svarene på netop det
  hovedspørgsmål. Skrevne svar og svar på opfølgende spørgsmål tæller ikke, og
  et spørgsmål uden svar tæller som 0 efter 7 dage.
- Tallene er pr. skabelon, emne, hovedspørgsmål og livsfase. Der er ingen oversigt i admin
  endnu.
- Bytter brugeren spørgsmål ("Et andet spørgsmål"), overskrives valget, og
  svarene tæller for den nye formulering. At nogen byttede væk, tæller ikke
  som et signal endnu.
### Primære og sekundære spørgsmål

Hvert af emnets tre hovedspørgsmål har ét **primært spørgsmål** og tre
**sekundære spørgsmål**. Det primære er det bedste spørgsmål til den side af
emnet og stilles hver gang: den formulering af hovedspørgsmålet, api'en har
valgt (se ovenfor). Kan fortælleren ikke svare på det, kan de vælge et af de
sekundære i stedet med "Et andet spørgsmål". Et sekundært spørgsmål er et
andet spørgsmål om samme side af emnet, ikke det primære med andre ord. Det
er den eneste del af banken, interviewet bruger; de opfølgende spørgsmål
skriver Haiku selv.

I koden og databasen hedder de sekundære spørgsmål stadig reserver
(`reserve`, `reserves`, `reserve_question_id`), og i admin hedder koblingen
"Reserve til".

- Et spørgsmål i banken er sekundært, når det har `topic_key` og
  `topic_question` (emnets nøgle og hovedspørgsmålets nummer, 0 er det
  første). Koblingen sættes i admin i spørgsmålets panel ("Reserve til"), så
  de sekundære spørgsmål kan rettes, tilføjes og arkiveres uden et deploy.
  Api'en afviser et emne eller nummer, der ikke findes i kataloget.
- Admin viser øverst på siden antallet af aktive sekundære spørgsmål pr.
  hovedspørgsmål (koral under tre). Spørgsmål uden kobling er mærket "Ikke i
  brug", og kortet over kategori og type er foldet sammen, fordi interviewet
  ikke vælger derfra endnu.
- Første version (migration `0058_reserve_questions_seed`, 25. nov. 2026)
  koblede de Notion-spørgsmål, der passede, og lagde nye ind med
  `source = 'reserve-v1'` og en engelsk tekst som maskinudkast. Hvert
  sekundært spørgsmål dækker sin egen side af emnet (fx søskende, kæledyr,
  ferier), så det ikke bare er det primære med andre ord. Den gav kun 10 af
  de 42 hovedspørgsmål tre sekundære spørgsmål og resten to. Migration
  `0059_reserve_questions_third` giver de 32 andre det tredje (to koblede
  Notion-spørgsmål og 30 nye med `source = 'reserve-v2'`).
- Migration `0066_reserve_questions_v3` (26. nov. 2026) afløser 28, der lå
  for tæt på det primære: dubletter, omformuleringer og tre ens spørgsmål
  under samme hovedspørgsmål. De fra Notion kobles fra, de andre arkiveres,
  og 28 nye med `source = 'reserve-v3'` får engelsk og ledetråde med det
  samme. Et sekundært spørgsmål spørger til noget konkret (en ting, en
  person, et sted, en slags begivenhed), som det primære ikke gør, så det
  kan være lettere at svare på.
- Hvert sekundært spørgsmål har sine egne ledetråde til "Hvis du går i stå"
  (`questions.prompts`, højst tre, uden variabler). De rettes i admin i samme
  panel, én pr. linje, og oversættes sammen med spørgsmålet i samme DeepL-kald
  (`question_translations.prompts`; `source_prompts` er kildens ledetråde ved
  oversættelsen, så en rettelse gør oversættelsen forældet som en rettet
  tekst). Migration `0061_question_prompts_seed` (25. nov. 2026) gav alle 126
  tre ledetråde på dansk og engelsk, skrevet til netop det spørgsmål. Står et
  sekundært spørgsmål uden ledetråde på et sprog, viser appen faste ledetråde
  (`STUCK_PROMPTS` i `interview.tsx`), og spørgsmålsbanken i admin mærker det
  "Mangler ledetråde" og tæller dem over listen, så nye huller bliver opdaget
  (`missingPrompts` i `packages/shared/src/question.ts`).
- De sekundære spørgsmål har ingen livsfaser, så de skal
  passe til alle aldre. Et spørgsmål med variabler eller uden tekst på bogens
  sprog vises ikke.
- `getStory` sender dem med under hvert hovedspørgsmål
  (`mainQuestions[].reserves`), kun mens der fortælles og kun til
  hovedspørgsmål uden svar.
- Et svar gemmes med `interview_messages.reserve_question_id` og
  hovedspørgsmålets nummer i `question_index`, så det tæller som et af emnets
  tre trin. Når bogen skrives, står svaret med det sekundære spørgsmål
  (`loadAnswers`). Svar på sekundære spørgsmål tæller ikke, når api'en lærer,
  hvilken formulering af det primære der virker (`choosePrompt`).

### Svarene

Brugeren svarer helst med stemmen. Hvert svar er en `interview_messages`-række
med `audio_path` og transskription. Interviewet streames over SSE.

**Bygget:** appen optager med MediaRecorder (webm/opus, på Safari mp4/aac) og
sender lyden som rå body til `POST /books/:id/interview/answers/audio`. Api'en
lægger den i den private bucket `audio` som `{bogId}/{svarId}.{endelse}` og
skriver rækken bagefter, så en række aldrig peger på en manglende fil. Højst
10 minutter og 25 MB pr. svar. Taler man længere, deler appen optagelsen hvert
5. minut og gemmer hver del som et svar til samme spørgsmål, mens man taler
videre (`apps/app/src/lib/answer-parts.ts`). En del ligger på enheden, til
api'en har den. 5 minutter (ca. 5 MB) er valgt, fordi Cloudflare afbryder en
upload efter ca. 100 sekunder (524), så en del også når frem på langsomt net.
På Android skifter mobilappen kun del, mens den er fremme, for Android giver
ikke mikrofonen til en del, der starter i baggrunden (den optager stilhed). I
baggrunden fortsætter delen op til de 10 minutter og stopper så med "Gem"
(`apps/mobile/src/features/recording/use-recorder.ts`). Skrevne svar går til
`POST /books/:id/interview/answers`.

Når lydsvaret er gemt, lægger api'en et job i køen `transcription` med svarets
id som job-id. Kaldet venter ikke på køen: uden Redis ville det hænge, og appen
ville beholde optagelsen som kladde, selvom svaret var gemt. Kommer jobbet ikke
i kø, står svaret som fejlet i "Dine svar" med "Prøv igen", og svarer køen
ikke, står det som "Skrives ned …". Det samme gælder jobbet til de opfølgende
spørgsmål, når et skrevet svar gemmes. Workeren henter lyden, sender den til Scribe (`scribe_v2`, med
bogens sprog som `language_code` og `no_verbatim`, der fjerner fyldord som
"øh", gentagelser og falske starter) og gemmer teksten i `content`, kun hvis den
stadig er tom. Prisen logges i `ai_usage` som trin `transcription`. Fejler
kaldet, prøver BullMQ igen op til 5 gange. Nøglen `ELEVENLABS_API_KEY` ligger
i workerens og (til diktering) api'ens pick-liste. Har brugeren samtykke til stemmen, men ingen stemmeprøve, lægger
transkriptionen et job i køen `voice-sample` (job-id `voice-sample-<userId>`).
Workeren tager brugerens længste lydsvar først på tværs af bøgerne, højst 120
sekunder, klipper dem sammen med ffmpeg til én mp3 i bucket'en
`voice-samples` og sletter bagefter den transskriberede lyd. Før prøven
gemmes, måles lydniveauet i udsnit af 50 ms (ffmpeg `astats`, før lydstyrken
normaliseres). `checkVoiceLevels` i `@storvify/shared` afviser prøven, hvis
stemmen er for svag (de højeste 10 % under -40 dBFS, `quiet`), eller hvis
stemmen ligger under 15 dB over pauserne (de stilleste 15 %, `noisy`).
Grænserne er et første bud og justeres efter rigtige optagelser. En afvist
prøve gemmes ikke; `voices.sample_issue` får grunden, prøven klippes ikke
igen, og appen beder brugeren indtale guidet. Den rå lyd ligger så til
7-dages-oprydningen. Den guidede optagelse tjekkes med samme regel i browseren,
før den kan gemmes, og en ny prøve nulstiller `sample_issue`. Under interviewet
venter jobbet, til der er 120 sekunders lyd, så prøven ikke låses fast på de
første svar. I købsboksen på smagsprøven klippes det, der er tilbage, hvis det er mindst
30 sekunder; ellers laves den guidede optagelse. Har brugeren
allerede en prøve, sletter transskriptionen lyden lige efter. Ellers sletter
7-dages-oprydningen den. Trin 2-5 herunder er ikke bygget endnu.

**Diktering i skriv-svaret (bygget).** I skriv-boksen i interviewet står en
mikrofon ved siden af "Gem". Brugeren taler, trykker stop, og appen sender
lyden som rå body til `POST /books/:id/interview/dictation`. Api'en kalder
Scribe direkte med samme indstillinger som lydsvarene (`transcribe` i
`packages/shared/src/scribe.ts`) og svarer med teksten, som appen sætter ind
ved markøren. Brugeren retter og gemmer selv svaret som et skrevet svar.
Lyden gemmes hverken i Storage, i databasen eller som kladde på enheden; kun
prisen logges i `ai_usage` som trin `dictation`. Api'en kalder Scribe selv i
stedet for at gå gennem køen, fordi brugeren venter på svaret. Derfor står
`ELEVENLABS_API_KEY` også i api'ens pick-liste.

**Opfølgende spørgsmål (bygget, første del af #14).** Når et svar under et
emne har fået tekst (efter transskriptionen, eller når et skrevet svar
gemmes), lægges et job på køen `follow-ups`. Det samme sker, når et svar
rettes eller slettes i "Dine svar" eller i interviewets ark, så spørgsmålene
ikke spørger til noget, der ikke står der mere. Dét job har et fast id pr.
emne og 15 sekunders forsinkelse (`followUpEditJob`), så flere rettelser i
træk giver ét job. Er alle emnets svar slettet, lukkes de åbne spørgsmål
(`replaced`), og interviewet viser emnets eget spørgsmål igen. Brugerens egen
periode i "Ét kapitel af livet" (`own`, docs/STORY_FLOW.md, "Perioden") får
først spørgsmål, når der er fortalt 5 minutter under den
(`OWN_PERIOD_MINUTES`); før det gør jobbet intet,
og næste svar lægger et nyt. Minimummet tælles med `minimumMinutes`: et
lydsvar tæller med sin længde, men højst så meget, som ordene rækker til ved
60 ord i minuttet (`MINIMUM_WORDS_PER_MINUTE`). Ringen om "Færdig" i
optageren tæller sekunder, så med ord ved 130 i minuttet hoppede den tilbage,
hver gang en del var transskriberet, når man talte langsomt. Nu går den kun
tilbage, når der næsten ikke blev sagt noget, og stilhed når aldrig minimum.
Dele, der er ved at blive sendt, tæller med i ringen. Bogens fremskridt
tæller stadig ord ved 130 i minuttet. Besluttet 2. dec. 2026. Trinnet er `followUpQuestions` i
`apps/worker/src/ai/steps.ts`:

- Haiku (`follow-up-questions` v4, mellem indsats) får emnets svar for sig,
  resten af bogens svar, emnets titel, de andre emners titler og de
  spørgsmål, der er stillet til emnet før, emnets tre hovedspørgsmål
  medregnet, så de ikke gentages. Den skriver op til tre uddybende
  spørgsmål (`deeper`) og op til tre i hver sin nye retning (`new_angle`), så
  der er nogle at bladre i ("Andre spørgsmål" på emnesiden). v1 skrev to og
  ét. Opus bruges ikke.
- Fra v4 (25. nov. 2026) skriver den to-tre ledetråde til hvert spørgsmål
  (`topic_follow_ups.prompts`), som interviewet viser under "Hvis du går i
  stå". Ledetrådene følger spørgsmålenes regler, men Jev tjekker dem ikke.
  Spørgsmål fra før v4 har ingen; så viser appen faste ledetråde for slagsen
  (`interview.stuck.*` i oversættelsesfilerne).
- Spørgsmålene holder sig til stigens trin 1-3 (konkret, hvem, sanser). De
  spørger ikke til følelser eller betydning, og ikke ind til sygdom, død,
  skilsmisse, konflikter, tro, seksualitet, politik eller økonomi, heller
  ikke når fortælleren selv har nævnt det.
- De skal være til at huske mange år efter (v3, 20. nov. 2026). v2 bad om
  sanser fra én bestemt dag ("Hvad kunne du se og høre, da I legede softgun
  i laden?"), og det husker de færreste. De uddybende spørger nu om det,
  fortælleren plejede at gøre, om personer og steder, fortælleren kendte
  godt, eller lader fortælleren vælge en episode ("Er der en gang i laden,
  du husker særligt godt?"). Sanser kun bredt om et kendt sted og én ad
  gangen, og kun én ting pr. spørgsmål.
- Jev tjekker hvert spørgsmål (`checkFollowUps` i `ai/jev.ts`, ét kald med
  hele bogens svar): fortæller svarene allerede det, der spørges om
  (`told`), går spørgsmålet ud fra noget, der ikke står i svarene
  (`assumes`), og kræver det små detaljer fra ét bestemt øjeblik, som de
  færreste husker (`hard`)? Kun spørgsmål med `told` højst 0,6, `assumes`
  højst 0,8 og `hard` højst 0,7 vises (`passesFollowUpCheck`). `hard` er
  målt på elleve spørgsmål skrevet til formålet (svære 0,73-0,86, gode højst
  0,67), så afstanden er lille. I eval med v3 lå Haikus egne spørgsmål på
  højst 0,60, så tjekket er et net under prompten. Fejler Jev, fejler jobbet og prøves igen,
  så et spørgsmål aldrig vises utjekket. Grænserne er målt på det opdigtede
  interview (15. nov. 2026) og er et første bud: de syv kendte dårlige
  spørgsmål blev fanget, og de ti gode beholdt, men afstanden på `assumes`
  er lille (0,76 mod 0,84). Grænserne er målt med v1 og er ikke målt igen
  med v2's flere spørgsmål.
- Uddybende spørgsmål kræver, at der er fortalt mindst 60 ord i emnet, talt
  over alle emnets svar (`DEEPER_MIN_WORDS` og `enoughToDeepen` i
  `packages/shared/src/follow-ups.ts`). Et kort svar giver smalle spørgsmål
  om små detaljer. Under grænsen smides Haikus uddybende spørgsmål væk før
  Jevs tjek, og kun dem i en ny retning kan vises; de fravalgte gemmes ikke,
  så admin ser dem ikke. Haiku skriver dem stadig, for prompten er ikke
  ændret. Grænsen er et første bud (ca. et halvt minuts tale) og er ikke målt
  på rigtige interviews (22. nov. 2026).
- De gemmes i `topic_follow_ups`. Nye spørgsmål afløser de åbne (`replaced`);
  besvarede bliver stående, fordi svaret peger på dem
  (`interview_messages.follow_up_id`). Kommer intet igennem Jev, bliver de
  åbne stående.
- Emnets hovedspørgsmål stilles i rækkefølge, og de opfølgende vises først,
  når alle tre har et svar (eget eller til et sekundært spørgsmål).
  `getStory` sender ingen `followUps` for emnet før da, så de hverken står
  imellem hovedspørgsmålene i interviewet eller ved siden af dem i "Dine
  svar" (26. nov. 2026). Derefter vises de kun, så længe emnet har fortalt
  mindre end `topicEnoughMinutes` (bogens minutter delt på emnerne, samme
  mål som ringen i "Dine svar"); er der nok, er der ingen opfølgende til
  emnet. Workeren laver dem stadig efter hvert svar; de åbne afløses bare af
  nye. Et emne med færre hovedspørgsmål end trin (ingen i bogtyper uden
  katalog, ét i et åbent emne og i brugerens egen periode) viser dem altid,
  når hovedspørgsmålene har svar, for dér er de emnets næste trin. Før
  30. nov. 2026 gjaldt målet også brugerens egen periode, så interviewet
  ventede forgæves på et spørgsmål, når der var fortalt nok. I de emner
  skriver workeren dem først, når der er fortalt `followUpMinutes` under
  emnet.
- Alle Haikus spørgsmål gemmes med Jevs tre tal (`told`, `assumes`, `hard`;
  M9, #102). Dem, Jev sorterer fra, får status `filtered` og vises aldrig,
  men admin kan se hvad og hvorfor, og de står blandt de stillede, så Haiku
  ikke foreslår dem igen. Spørgsmål fra før 20. nov. 2026 har ingen tal.
- Fortælleren kan melde et spørgsmål med "Passer ikke?" (`follow_up_reports`,
  M9, #101). I admin ("AI-meldinger", #103) ses meldingerne med grund,
  Jevs tal og promptversion, og ved et klik svarene, spørgsmålet blev lavet
  ud fra. Staff vurderer hver melding som rimelig (AI'en tog fejl) eller ikke
  rimelig. Siden viser også pr. promptversion, hvor mange spørgsmål der er
  lavet, sorteret fra (og på hvilket af Jevs tal) og meldt, så en ny version
  kan sammenlignes med den forrige.
- Jevs tre grænser kan rettes af staff i admin under "Guardrails" (#104).
  Hver ændring er en ny række i `follow_up_thresholds`, og den seneste
  gælder; uden rækker gælder kodens standard (`FOLLOW_UP_DEFAULTS`).
  Workeren læser dem, hver gang den sorterer spørgsmål fra
  (`loadFollowUpThresholds` i `packages/db`). Før en ny grænse gemmes, viser
  siden, hvor mange spørgsmål med tal den ville sortere fra, og hvor mange
  meldinger vurderet som rimelige den ville fange. Promptens regler kan kun
  ses i admin; de ændres i koden med en ny version og eval.
- Løkken fra melding til bedre spørgsmål (#105): fortælleren melder
  ("Passer ikke?"), staff vurderer i admin, og `pnpm -F @storvify/worker
  eval:reports` bruger de vurderede meldinger som testsager. Den læser fra
  databasen og skriver kun spørgsmålene og tallene til `eval-output/`
  (gitignored), aldrig svarene. Meldinger uden tal (fra før #102) tjekkes af
  Jev igen som i drift (`jevAnswers`). Rimelige meldinger skal sorteres fra;
  ikke rimelige og viste spørgsmål uden melding er gode. For en række
  grænser for `assumes` viser den, hvor mange rimelige der fanges, og hvor
  mange gode det koster. En ny grænse sættes i admin; en ny prompt laves i
  koden og måles med `eval:follow-ups` og `eval:reports`.
- Trinnet er et tilbud og spærrer ikke: fejler jobbet, viser interviewet
  hovedspørgsmålet, og næste svar under emnet lægger et nyt job. Jobbet
  stopper, når bogen har en story bible.
- Spørgsmålet når kun bogen gennem godkendte fakta. Story bible ser det som
  kontekst (`↳ "…"` under svarets mærke, `renderAnswersWithQuestions`), og
  `story-bible` v3 siger, at det aldrig er kilde. Jev tjekker stadig kun mod
  selve svaret, så et faktum, der læner sig på spørgsmålet, står under "Skal
  tjekkes" hos fortælleren. Skrivebrief og kapitler får ikke spørgsmålene:
  i eval tog briefen ellers en forkert forudsætning i et spørgsmål med, som
  om fortælleren havde sagt den.
- Svar på opfølgninger tæller ikke i læringen af hovedspørgsmålenes
  formuleringer (`choosePrompt`).
- Prisen logges som `follow_up_questions` og `follow_up_check` og tæller med
  i loftet pr. bog. Et sæt spørgsmål koster ca. $0,001.

`pnpm -F @storvify/worker eval:follow-ups` kører trinnet på et interview fra
en fil og viser Jevs sandsynligheder. Live-opfølgning under selve svaret og
Jevs vurdering af, om et svar er konkret nok, er stadig ikke bygget.

For hvert svar:

1. Lyden uploades til Storage, og Scribe transskriberer uden fyldord
   (`no_verbatim`). Transskriptionen gemmes uændret i `content`; vi renser
   ikke selv teksten bagefter. AI'en arbejder kun på teksten, aldrig på lyden.
   Den rå lyd slettes lige efter transskriptionen, når brugeren har en
   stemmeprøve. Uden en prøve ligger den til 7-dages-oprydningen, også efter et
   nej (`docs/DOMAIN.md`).
2. **Moderation (Jev, ja/nej):** indeholder svaret følsomme oplysninger (CPR,
   andres helbred) eller upassende indhold? Ja: marker, spørg evt. om det skal
   med.
3. **Dækning (Jev, ja/nej pr. emne):** skabelonen har en fast emneliste
   (barndom, arbejde, kærlighed ...). For hvert emne, svaret berører: "Er
   emnet nu dækket med mindst én konkret historie?" Koden fører et dækningskort
   i `interview_sessions.coverage`.
4. **Opfølgning (Jev, score):** er svaret konkret (navne, steder, episoder)
   eller generelt ("det var en god tid")? Lav score: Haiku skriver et
   opfølgende spørgsmål til samme emne.
5. **Næste emne (Jev, valg):** blandt de udækkede emner, hvilket hænger bedst
   sammen med det, brugeren lige fortalte? Haiku formulerer spørgsmålet.

Interviewet er færdigt, når koden ser, at alle påkrævede emner er dækket. Jev
afgør det ikke i én helhedsvurdering. `completeness` = andel dækkede emner.

Navne staves ofte forkert i transskriptionen. Vi retter ikke i den, men samler
navne, steder og årstal i en liste i fase 2, som brugeren retter én gang.
Brugeren kan dog selv rette teksten i et svar på `/books/:id/answers/:emne`,
mens bogen er i interviewet (`docs/STORY_FLOW.md`). Rettelsen overskriver
`content`; den oprindelige transskription gemmes ikke ved siden af.

## Fortæl frit i pipelinen (plan)

Fortæl frit (`docs/STORY_FLOW.md`) afviger kun i fase 1 og 3. Fra fase 2 er
pipelinen den samme som for guidede bøger, så den bygges én gang.

| Fase | Guidet | Fortæl frit |
| --- | --- | --- |
| 1. Indsamling | Emner fra skabelonen, dækningskort | Minder uden emne, færdig ved 45 min (`FREE_TALK_MINIMUM_MINUTES`) |
| 1b. Luk hullerne | Ikke nødvendig | Nyt trin, se nedenfor |
| 2. Fakta | Over alle svar | Over alle minder. Samme story bible |
| 3. Disposition | Brugerens emner i brugerens rækkefølge er rammen | Ingen ramme: Opus vælger den bedste opbygning ud fra story bible alene (kronologisk, tematisk, vendepunkt) |
| 4-6 | Ens | Ens |

**1b. Luk hullerne.** Når minimum er nået, og før fase 2:

1. Opus laver en kort oversigt over minderne: perioder, personer, steder.
2. **Jev (ja/nej pr. punkt):** findes der mindst én konkret episode om
   perioden eller personen? Koden samler hullerne.
3. Haiku formulerer 3-5 korte spørgsmål til de største huller, fra
   opfølgningsstigen. De vises i Fortæl frit som forslag, ikke som et
   interview, og kan springes over.
4. Svarene er almindelige minder. Derefter starter fase 2.

**Bygget (#60):** `POST /books/:id/gaps` lægger ét job på køen `gaps`, når
minimum er nået, og alle lydminder er skrevet ned. Minder-siden kalder det af
sig selv, første gang der er nok. Trinnet er `findGaps` i
`apps/worker/src/ai/steps.ts`:

- Opus (`memory-overview` v1) giver højst 12 punkter med de minder, de
  nævnes i. Et punkt uden et minde, der findes, kommer ikke med.
- Jev (`hasEpisode`, ét kald pr. punkt med punktets minder) giver en
  sandsynlighed for en konkret episode. Punkter på 0,7 eller derunder er
  huller (`GAP_HAS_EPISODE`), og de fem laveste vælges (`largestGaps`,
  `MAX_GAP_QUESTIONS`). Uden huller stilles ingen spørgsmål, og Haiku kaldes
  ikke.
- Haiku (`gap-questions` v1) skriver ét spørgsmål pr. hul på stigens første
  trin (konkret). Der kan derfor komme færre end tre.
- Spørgsmålene gemmes i `memory_gaps.questions` med `open`, `answered` eller
  `skipped`. `PATCH /books/:id/gaps/:spørgsmålId` sætter de to sidste. Svaret
  er et almindeligt minde uden henvisning til spørgsmålet.
- Trinnet er et tilbud og spærrer ikke: `POST /books/:id/facts` kræver det
  ikke, og et fejlet job kan startes igen. Prisen logges som
  `memory_overview`, `gap_check` og `gap_questions` og tæller med i loftet pr.
  bog.

Ikke prøvet mod rigtige minder endnu: promptene og grænsen på 0,7 er et første
bud.

## 2. Fakta (story bible)

**Bygget (første version):**

- **Start:** `POST /books/:id/facts`, når der er fortalt nok: i en guidet bog
  har alle emner et svar, og bogen er mindst 70 % fuld (`enoughForBook`,
  `BOOK_ENOUGH_SHARE`). En fuld bog har 4,5 minutter pr. side
  (`MINUTES_PER_PAGE`, `bookMinutes`): 45 minutter til 10 sider, 90 til
  Livshistoriens 20. Minutterne deles ligeligt på bogens emner
  (`topicEnoughMinutes`): 15 pr. emne med 3 emner, 9 med 5, ca. 5½ med 8.
  Hvert emne tæller højst med sit mål. I Fortæl frit de samme 45 minutter. Alle lydsvar skal være transskriberet.
  Knappen "Gør klar til bogen" står i storyflowet og på minder-siden.
- **Volapyk-tjek (30. nov. 2026):** før Opus læser, tjekker faktajobbet, at
  der er noget at skrive ud fra. Uden det gik en bog med fyldtekst (lorem
  ipsum) hele vejen til kapitel 1 og stemmeteaser.
  - Jev får ét ja/nej pr. svar, ét kald pr. svar og otte ad gangen
    (`checkReal` i `ai/jev.ts`, trin `answer_check`): er det rigtigt sprog,
    hvor et menneske fortæller eller svarer på noget? Under 0,5
    (`UNCLEAR_BELOW`) er svaret uklart.
  - Fylder de uklare svar mere end 20 % af ordene (`UNCLEAR_SHARE`,
    `unclearAnswers` i `packages/shared/src/facts.ts`), stopper jobbet før
    Opus. Et enkelt uklart svar i en ellers god bog stopper ikke noget.
  - Nettet under Jev, efter Opus: giver svarene færre end 2 fakta pr. 1.000
    ord (`tooFewFacts`), er der heller ikke nok. Rigtige bøger har givet
    5-15, fyldtekst 0-1,2. Så markeres de svar, der ikke gav et eneste
    faktum.
  - Stopper jobbet, slettes rækken i `story_bibles`, så bogen står i
    interviewet (eller minderne) igen, og de berørte svar får
    `interview_messages.unclear_at`. Overblikket viser "Se lige nogle af
    dine svar igennem" med et link til "Dine svar", hvor svarene er
    markeret (`docs/STORY_FLOW.md`). Markeringen forsvinder, når svaret
    rettes, og alle markeringer afløses, næste gang bogen gøres klar. Der
    sendes ingen mail, og jobbet fejler ikke.
  - Målt med `pnpm -F @storvify/worker eval:unclear` på opdigtede svar
    (`unclear-test-da.json` og det lange interview): 38 rigtige svar lå på
    0,97-0,99, også korte svar, talesprog, dialekt og engelsk, og 11 stykker
    fyldtekst (lorem ipsum, tastaturtryk, testtekst, tilfældige ord) på
    0,02-0,24. Andelen på 20 % og de 2 fakta pr. 1.000 ord er første bud og
    er ikke målt på rigtige interviews. Sammenhængende tekst, der ikke
    handler om fortælleren, fanger Jev ikke; dér er nettet det eneste.
  - I Fortæl frit kan et minde hverken rettes eller slettes endnu, så
    fortælleren kan kun fortælle mere, og de markerede minder tæller stadig
    med i minutterne.
- **Udtræk:** jobbet `facts` i workeren (`apps/worker/src/facts`). Alle svar
  og minder får korte mærker ([S1], [S2] …), og Opus (`claude-opus-5-5`,
  effort `high`) returnerer fakta som personer, steder, tidspunkter,
  begivenheder og citater. Hvert faktum har de svar, det kom fra, og et
  ordret citat. Prompten er `story-bible` v4 i `@storvify/prompts`. v3
  siger, at et opfølgende spørgsmål kun er kontekst og aldrig kilde, og
  Jev får ikke spørgsmålet, så fakta, der bygger på det, markeres. v2 gør
  `detail` kort (højst 8 ord) og uden "fortælleren" eller pronomen ("Else ·
  mor"), fordi brugeren læser fakta om sig selv, og fordi detail også går
  videre til dispositionen og kapitlerne, hvor "din" kunne læses som
  læserens. Et citats value er selve citatet, ikke en overskrift.
- **Tjek:** koden tjekker, at citatet står i et af svarene
  (`quoteInSource`, uden hensyn til tegnsætning og store bogstaver), og Jev
  får ét ja/nej pr. faktum: står det i de svar, det peger på
  (`apps/worker/src/ai/jev.ts`)? Fakta med de samme svar stilles i ét kald,
  med fortællerens navn i state. Kræver begge dele, og siger Jev ikke tydeligt
  ja (over 0,7, også det usikre bånd), er faktum `supported = false` og vises
  under "Skal tjekkes". Et faktum uden et svar, der findes, kommer ikke med.
  Fejler TypeSafe, fejler jobbet og prøves igen, så fakta aldrig gemmes
  utjekket.
- **Modstrid (v4, 23. nov. 2026):** siger svarene forskellige ting om det
  samme (to årstal, to stavemåder, to aldre), vælger Opus ikke selv. Det
  andet svar står i `alternatives` med eget citat og egne svar, og
  `question` er spørgsmålet til fortælleren ("Hvornår mødte du Lene?").
  Jev tjekker hvert alternativ som et faktum (i samme `fact_check`-kald), og
  koden tjekker citatet. Derefter ét Jev-kald pr. faktum med alternativer
  (`checkDoubts`, trin `fact_doubt`): et ja/nej, om svarene virkelig
  modsiger hinanden (under 0,3 droppes alternativerne, så brugeren ikke
  spørges om noget, der begge dele kan være rigtigt), og et valg af det
  rigtige svar med bogens andre fakta i state, så Jev kan regne "Jeg var 25"
  mod et fødselsår. Over 0,7 er det `suggested` og valgt på forhånd; ellers
  vælger brugeren selv.
- **Kun navne, steder og tidspunkter tjekkes** (`CHECKED_FACT_KINDS`).
  Begivenheder og citater bruges i bogen, men vises ikke; en begivenhed
  eller et citat, vi ikke fandt i svarene, gemmes ikke.
- **Data:** `story_bibles` (én pr. bog: `extracting`, `review`, `approved`,
  `failed`, prompt-version, fejl) og `story_facts` (migration 0014;
  `alternatives`, `question` og `suggested` fra migration 0054). RLS uden
  policies, som interviewet. Kører jobbet igen, erstattes fakta.
- **Fejl:** 3 forsøg. Fejler det sidste, bliver status `failed`, og brugeren
  kan starte igen.
- **Godkendelse** (designet "D11 Tjek fakta"): `/books/:id/facts` viser en
  tidslinje over tidspunkterne med årstal, det, vi er i tvivl om, ét ad
  gangen, og resten grupperet med søgning. Ved modstrid vælger brugeren et
  af svarene, skriver et andet eller siger "Jeg ved det ikke" (begge svar
  gemmes med "eller", så bogen skriver det åbent). Fandt vi det ikke i
  svarene: "Ja, det passer" (gemmes uændret), ret det, eller "Det har jeg
  ikke sagt" (`DELETE /books/:id/facts/:factId`). Brugeren retter
  (`PATCH /books/:id/facts/:factId`) og godkender
  (`POST /books/:id/facts/approve`), som afvises, så længe der er tvivl
  (`inDoubt`). Derefter er trinnet `outline`. Svarenes lyd afspilles ikke:
  den rå lyd er slettet, når den er transskriberet (`docs/RETENTION.md`).
- **Pris:** logges i `ai_usage` som trin `story_bible` (Opus) og
  `answer_check`, `fact_check` og `fact_doubt` (Jev, ét pr. kald).

Betalingsmuren står efter kapitel 1, ikke før story bible (`docs/DOMAIN.md`,
"Smagsprøve og betaling"). Databehandleraftalen
med TypeSafe skal være på plads, før rigtige brugeres svar sendes til Jev.

**Planen:**

1. Opus læser hele interviewet og udtrækker strukturerede fakta: personer,
   steder, årstal, begivenheder, ordrette citater, tone. Hvert faktum får `id`
   og `source_message_ids`.
2. **Jev pr. faktum (ja/nej):** "Står det her faktisk i det citerede svar?"
   Fanger, når Opus digter eller blander to historier. Nej: faktum markeres til
   brugeren.
3. Brugeren ser navne og stavning, årstal og markerede fakta, retter og
   godkender. Herefter er story bible eneste sandhed.

## 3. Disposition

**Bygget (første version):**

- **Start:** når story bible godkendes, oprettes `book_outlines` med status
  `drafting`, og jobbet `outline` lægges i køen. Fejler det, kan brugeren
  starte igen med "Prøv igen" i overblikket (`POST /books/:id/outline`).
- **Forslag:** Opus får de godkendte fakta som [F1], [F2] … og, i en guidet
  bog, bogens emner i brugerens rækkefølge som ramme (lagt i opsætningen).
  Fortæl frit har ingen ramme. Svaret er ét forslag: Opus vælger den form, der
  passer bedst (`chronological`, `thematic` eller `turning_point`), og følger
  emnernes rækkefølge med ét kapitel pr. emne. Prompten er `outline` v2 (v1
  bad om 2-3 forslag, som brugeren valgte imellem).
- **Dækning:** koden tjekker, at hver begivenhed og hvert citat har et
  kapitel i hvert forslag (`unplacedFacts`). Mangler noget, bedes Opus én
  gang om at placere det i samme samtale. Personer, steder og tidspunkter
  kræves ikke.
- **Valg:** ingen. Workeren gemmer forslaget som valgt (`chosen = 0`) og
  starter skrivningen selv (samme `book_writings` og job som `startWriting` i
  api'en), så bogens trin bliver `writing`. `/books/:id/outline` viser kun
  forslagskortene til bøger fra v1 og sender ellers videre til overblikket. Bøger fra v1, der står i `choosing`, kan stadig vælge med
  `POST /books/:id/outline/choose`. Der sendes ingen mail ved dispositionen.
- **Data:** `book_outlines` (én pr. bog: status, forslag som jsonb, valget,
  prompt-version, fejl), migration 0015. RLS uden policies.
- **Pris:** logges i `ai_usage` som trin `outline`, ét kald pr. forsøg.

**Planen:**

1. Opus laver én disposition og vælger selv formen (kronologisk, tematisk,
   vendepunkt). Hvert kapitel lister de fakta-id'er, det skal bruge.
2. Koden tjekker dækning: kommer de vigtige fakta og alle citater med et sted?
   Mangler noget, bedes Opus placere dem.
3. Brugeren vælger ikke formen. Det er stadig brugerens bog: de vælger emnerne
   og lægger dem i den rækkefølge, bogen skal følge (besluttet 12. nov. 2026).
   Jev scorer ikke helheden.

## 4-6. Bogen bliver skrevet (plan v2)

Erstatter den første skitse af fase 4-6. Ikke bygget. Målet er en bog, der
er pengene værd: sand, lyder som fortælleren, er konkret og hænger sammen.

**Jeg-form (besluttet 7. nov. 2026).** Bogen skrives i første person, fordi
det er fortælleren selv, der taler. Den læses op med fortællerens egen stemme,
og egne ord fra svarene kan bruges ordret. Tredje person bliver først
relevant for bøger om en anden (mindebog).

### Regler og rammer

Reglerne for, hvordan en bog bygges, ligger ét sted:
`packages/prompts/src/book-rules.ts` (`BOOK_RULES`, version 2). Skriveren får
dem i hvert kald, kodetjekket bruger klichélisten (`BANNED_PHRASES`), og
kvalitetsdommeren skal bruge dem som rubrik. Hver regel er mærket med, hvem
der håndhæver den: `code`, `facts` eller `judge`.

- **Fælles regler:** jeg-form, kun fakta og svar, fortællerens egne ord,
  scener frem for opsummering, ingen moral eller tolkning af følelser,
  svære emner med fortællerens egen vægt, kapitler der åbner i en scene og
  slutter med fortællerens egne ord, navne som i fakta, almindeligt dansk
  uden tankestreger og klichéer, kun bogens tekst uden noter eller
  pladsholdere til forfatteren, og længde inden for 15 %. Version 2 kom med
  noterne (#99): med meget korte svar skrev modellen "[Her mangler svar fra
  …]" i kapitlet. Kodetjekket fanger klammer (fundet `note`), og afsnittet
  skrives om. Er der for lidt materiale, skal kapitlet hellere blive kortere.
  Står der stadig klammer efter sidste rettelse, fjerner `polishChapter` dem
  (`stripNotes`), og et afsnit, der kun var en note, udgår.
- **Rammer pr. bogtype (`BOOK_FRAMES`):** tragten for Ét kapitel af livet,
  en bue fra barndom til i dag for Livshistorie, henvendt til modtageren for
  Brev til fremtiden, og dispositionen alene for Fortæl frit.
- **Længde (`TARGET_WORDS` i `@storvify/shared`):** 2.500 ord (10 sider) for
  alle, undtagen Livshistorie med 5.000 ord (20 sider). Det er det, kunden
  køber. Skrivebriefet og kapitlerne får `writingWords`, som ligger 15 %
  højere regnet nedefra (2.942 og 5.883 ord), så bogen ikke lander under
  sidetallet (`docs/DOMAIN.md`, "Sider og pris").

En ændret regel giver en ny version af reglerne og af de prompts, der
bruger dem.

### Hvad "god" betyder

Én rubrik bruges både af AI'en, når den vurderer, og af os, når vi tester:

| Mål | Betyder | Hvem tjekker |
| --- | --- | --- |
| Sand | Intet, der ikke står i story bible eller svarene | Kode + Jev (indtil da Haiku) |
| Fortællerens stemme | Ordvalg, vendinger og humor fra svarene. Egne ord ordret, hvor de er gode | Opus som dommer |
| Konkret | Scener, sanser, navne og årstal frem for "det var en god tid" | Opus som dommer |
| Sammenhæng | Ingen gentagelser, samme stavemåde, tidslinjen holder | Kode + Jev + Opus |
| Sprog | Korrekt dansk, ingen AI-klichéer, ingen tankestreger | Kode + Opus |
| Længde | Passer til produktet (10 sider ≈ 2.500 ord) | Kode |

### Trin for trin

**Bygget:** 4a-6 (`apps/worker/src/writing`, `apps/worker/src/ai/review.ts`,
migration 0016). Starter
af sig selv, når dispositionen er valgt, og kan startes igen med
`POST /books/:id/write`, når den er fejlet. Kapitlerne ligger i
`book_chapters` med afsnit og fundene fra kodetjekket. Afvigelse fra planen:
hvert kapitel får de forrige kapitler i fuld længde i stedet for et resumé
fra Haiku, fordi 10-20 sider er kort nok, og det giver bedre sammenhæng.
Kunden læser teksten, når helhedslæsningen er kørt (`/books/:id/review`, se
"Gennemlæsning og lås"). Kvalitetskøen er ikke bygget.

Sådan er 5b-6 bygget: Jev tjekker påstandene (dansk-testen af faktatjek gav
67/68), og Haiku deler kun afsnittene op. Overgange uden fakta tjekkes ikke.
Dommerens mål på 1-2 og de afsnit, den vil have skrevet om, gemmes som fund
af typen `quality`, og en påstand, Jev ikke finder, som `unsupported_claim`.
Efter 2 runder med rettelser gemmes de fund, der er tilbage, med kapitlet.
Dommeren er ikke kalibreret mod mennesker endnu, så den markerer og får
afsnit skrevet om, men stopper aldrig et kapitel. Prompterne er `claims`,
`chapter-judge`, `paragraph-revise` og `book-read` v1
(`packages/prompts/src/book-review.ts`). Eval-scriptet kører de samme trin.
Ingen af dem er kørt mod den rigtige API endnu.

**4a. Skrivebrief (Opus, én gang pr. bog).** Ud fra story bible og alle
svar: fortællerens stemme (typiske ord og vendinger, sætningslængde, humor),
tone, modtager, hvert kapitels rolle i buen og antal ord pr. kapitel. Briefen,
story bible og svarene ligger først i alle senere kald og caches, så de kun
betales fuldt én gang.

**4b. Kapitel for kapitel (Opus, effort `high`).** Kapitlerne skrives efter
hinanden, ikke parallelt, så hvert kapitel kender slutningen på det forrige
og et kort resumé af resten (resuméet laver Haiku). Hvert kald får kapitlets
fakta og **de svar, de kom fra, i fuld længde**, fordi stemmen og detaljerne
står i svarene, ikke i fakta. Output er struktureret: afsnit med id, tekst og
de fakta-id'er, afsnittet bygger på. Afsnit uden fakta (overgange) markeres.

**5a. Kodetjek (gratis, hvert kapitel):**

- Ordtal inden for ±15 % af målet.
- Hvert navn, sted og årstal i teksten findes i story bible. Ellers markeres
  afsnittet.
- Ordrette citater står i svarene (`quoteInSource`).
- Kapitlets begivenheder og citater fra dispositionen er brugt.
- Ingen ord fra listen over klichéer og tankestreger.

**5b. Faktatjek pr. påstand.** Haiku deler afsnittene op i korte påstande
(navne, årstal, steder, begivenheder). En anden model end den, der skrev, så
tjekket er uafhængigt. Hver påstand får ja/nej: "Støttes den af disse fakta
og svar?". Jev gør det, når dansk-testen er bestået. Indtil da Haiku, og
under Jevs tærskel tager Opus over. Gentagelse tjekkes kun mellem afsnit med
de samme fakta-id'er.

**5c. Kvalitetsdom (Opus, nyt kald uden skrivesamtalen).** Rubrikken ovenfor,
1-5 pr. mål, med citat fra teksten som begrundelse. Et nyt kald, fordi en
model, der dømmer sin egen samtale, er for venlig. Jev bruges ikke her: det
er smag om lange tekster.

**5d. Ret kun det, der fejler.** Opus omskriver de afsnit, der fejlede i 5a-c,
med besked om hvorfor. De går gennem 5a-b igen. Højst 2 runder. Fejler et
afsnit stadig, markeres det til brugeren (og til os, se kvalitetskøen).

**6. Helhedslæsning (Opus, hele bogen).** Overgange, gentagelser på tværs af
kapitler, stavemåder, tidslinjen og om slutningen lander. Output er en liste
af rettelser (afsnit-id, ny tekst, grund), ikke en ny bog, så kun ændrede
afsnit går gennem 5a-b igen. Kapitel 1 er låst (`book-read` v2): kunden har
læst det som smagsprøve før købet, så det rettes ikke her (`docs/DOMAIN.md`,
"Smagsprøve og betaling"). En rettelse uden tekst kasseres (`usableRevisions`
i `@storvify/shared`), også i 5d og i ønsker om ændringer: modellen svarer med
tom tekst, når den vil slette en gentagelse, og så stod afsnittet tomt i
bogen. Det oprindelige afsnit bliver stående.

**Gennemlæsning og lås.** Brugeren læser bogen og kan bede om ændringer
("gør kapitel 3 kortere"): Jev vælger handling og afsnit, Opus udfører, 5a-b
kører på det ændrede. Brugeren godkender, og teksten låses (`locked_at`).
Først derefter laves lyd. Bygget: læsningen og låsen (`GET /books/:id/chapters`
og `POST /books/:id/chapters/approve`, siden i `docs/STORY_FLOW.md`).

**Ønsker om ændringer (bygget, #17).** På kapitelsiden fortæller eller skriver
brugeren et ønske til det kapitel (`POST /books/:id/chapters/:index/requests`,
`/requests/audio` for lyd). Har brugeren markeret et afsnit, følger dets id
med (`paragraph_id`), og api'en afviser et id, der ikke står i kapitlet.
Ønsket gemmes i `chapter_requests`, og jobbet på
køen `chapter-requests` (`apps/worker/src/requests`):

1. Transskriberer et indtalt ønske med Scribe og sletter lyden.
2. Jev vælger handling (forkort, uddyb, ret tone, ret fakta) og svarer ja/nej
   pr. afsnit (`routeRequest` i `ai/jev.ts`). Er et afsnit markeret, får Jev
   kun det, så kun det kan ændres; er det væk, vælger Jev i hele kapitlet.
   Under 0,7 gætter vi ikke: ønsket
   bliver `unclear`, og brugeren bedes sige det mere præcist.
3. Opus omskriver kun de valgte afsnit (`chapter-request` v1). Ingen nye eller
   slettede afsnit, så id'erne holder til lyd og PDF.
4. Kodetjek (5a) og faktatjek (5b) på det ændrede. Ønsket tæller som kilde, så
   "det var 1965" ikke bliver et fund. Story bible ændres ikke.

Forslaget venter på "Behold" eller "Fortryd". Behold kræver, at kapitlet ikke
er ændret siden (`base_version`), ellers kasseres forslaget. Højst ét åbent
ønske pr. kapitel, og bogen kan ikke godkendes, mens et ønske er åbent.
Dommeren (5c) og rettelsesrunderne kører ikke på ønsker. Pris logges som
`chapter_request_*` og tæller med i loftet pr. bog. Ikke kørt mod den rigtige
API endnu.

**Meldinger om teksten (bygget 24. dec. 2026).** Trykker brugeren på et afsnit,
vælger de mellem tre ting:

- **"Bed om en ændring"**: et ønske som ovenfor.
- **"Det har jeg ikke sagt"**: også et ønske (`chapter_requests.not_said`), men
  brugeren fortæller, hvad der er forkert. Jev springes over, handlingen er
  altid "ret fakta" i det afsnit, og ønsket får en linje foran i prompten og
  faktatjekket, så det forkerte ikke læses som en kilde. Api'en gemmer samtidig
  en melding, så vi kan se, hvor AI'en digter.
- **"Anmeld teksten"**: stødende, krænker en person eller noget andet
  (`POST /books/:id/chapters/:index/reports`). Teksten ændres ikke; bagefter
  tilbydes "Bed om en ændring".

På smagsprøven og i en færdig bog kan teksten ikke ændres. Dér åbner "Noget
galt med teksten?" et ark, hvor "Det har jeg ikke sagt" er en af grundene og kun
en melding. Google Play kræver, at AI-tekst kan anmeldes inde i appen.
Meldingerne ligger i `chapter_reports` og vurderes i admin under "AI-meldinger",
fanen "Bogens tekst", hvor vi kun ser det meldte afsnit.

### Hvem gør hvad

| Model | Opgaver | Hvorfor |
| --- | --- | --- |
| Opus 5.5 | Skrivebrief, kapitler, omskrivning, kvalitetsdom, helhedslæsning | Al ny tekst og al smag |
| Haiku 5.5 | Resuméer, deling i påstande, faktatjek indtil Jev er testet | Billigt og hurtigt, uafhængigt af skriveren |
| Jev | Faktatjek pr. påstand, gentagelse, routing af ønsker i editoren | Korte ja/nej og valg, med sandsynlighed |
| Kode | Ordtal, navne, årstal, citater, dækning, klichéliste | Gratis og deterministisk |

### Pris pr. 10-siders bog (overslag)

| Trin | Pris |
| --- | --- |
| Skrivebrief | ca. $0,15 |
| 4 kapitler (cache efter første) | ca. $0,60 |
| Faktatjek (Haiku, senere Jev) | ca. $0,02 |
| Kvalitetsdom og omskrivninger | ca. $0,40 |
| Helhedslæsning | ca. $0,15 |
| **Tekst i alt** | **ca. $1,30-2** |

Det passer i budgettet på ca. 40 kr. pr. bog, hvor lyd er 70-75 %.

### Før vi stoler på det: eval

1. **Testsæt:** de 5 interviews fra dansk-testen (og det opdigtede i repoet)
   køres hele vejen til bog.
2. **Menneskelig dom:** Tobias, Marc og 2-3 testlæsere scorer hvert kapitel
   efter rubrikken, uden at vide hvilken variant de læser.
3. **Kalibrering:** Opus-dommerens scorer sammenlignes med menneskenes. Skal
   ligge tæt, før vi bruger dommeren til at stoppe et kapitel.
4. **Varianter:** effort `high` mod `xhigh`, med og uden fulde svar i
   kaldet. Prompts versioneres, så en ny version kan køres mod samme sæt.
5. **Kvalitetskø i starten:** de første betalende bøger læses af os i admin,
   før kunden ser dem. Fjernes, når dommeren og menneskene er enige.

### Data

`book_chapters` fra `docs/DOMAIN.md` (book_id, index, content jsonb, status,
version, locked_at). `content` er afsnit med id, tekst og fakta-id'er, så
faktatjek, editor, PDF og lyd med timestamps bruger samme id'er. Vurderinger
og fejlede tjek gemmes pr. afsnit, så kvalitetskøen kan vise dem.

## Redigering efter låsen

- **Jev (valg):** "gør kapitel 3 kortere" → handling (forkort, uddyb, ret tone,
  ret fakta) og hvilket kapitel eller afsnit.
- Opus udfører, og fase 5 kører på det ændrede afsnit.
- Ændrer det tekst, der allerede har lyd, tæller det som genindspilning.

## Oplæsning (plan)

Hvorfor kloner kun lever i ét job, står i `docs/DOMAIN.md` ("Stemmen"). Kræver
samtykke 2 (`docs/DOMAIN.md`, "Samtykke").

1. **Ét lydjob gør det hele** på køen `audio` i workeren: klon fra
   stemmeprøven (`POST /v1/voices/add`), lav lyden med timestamps, slet klonen
   (`DELETE /v1/voices/{voice_id}`) i en `finally`. Ingen anden kode opretter
   kloner, så antal job i gang er antal pladser i brug.
2. **Loft over hele køen** med BullMQ's `queue.setGlobalConcurrency(n)`, som
   gælder på tværs af worker-instanser. `n` er antal pladser minus 1-2 i
   buffer. Resten venter i køen.
3. **Ét job pr. opgave:** teaser (som også er testen af klonen), hele bogen (én klon for hele
   bogen) og genindspilning af et kapitel.
4. **Oprydning:** et job sletter jævnligt stemmer på kontoen, der ikke hører
   til et job i gang og er ældre end en time, så et nedbrud ikke lækker
   pladser.

Bygget: teaseren til smagsprøven (`apps/worker/src/audio/audio.processor.ts`).
Ét job pr. bog og stemme på køen `audio`: `eleven_v4` (skiftet fra
`eleven_multilingual_v2` 21. dec. 2026, fordi årstal og tal ellers lød forkert
på dansk; samme listepris) med
timestamps pr. tegn, som laves om til tider pr. ord (`audio_tracks.words`).
Lyden er mp3 i 192 kbps (`mp3_44100_192`), som kræver ElevenLabs Creator
eller højere. Storvify er på Creator fra 14. nov. 2026; Instant Voice
Cloning kræver mindst Starter.
Egen stemme klones fra stemmeprøven og slettes i `finally`. Storvifys stemmer
(Ida og Mads) er ElevenLabs' standardstemmer og skal lyttes igennem på dansk.
Prisen logges i `ai_usage` som `preview_teaser` og tæller med i loftet pr. bog.
Tal og årstal skrives ud som danske ord, før teksten sendes (`speak()` i
`elevenlabs.ts`, reglerne i `danish-numbers.ts`): 1962 bliver til "nitten
hundrede og toogtres", "1. maj" til "første maj". Tiderne flyttes tilbage til
den viste tekst, så markeringen af ordene passer. Tal, der hører sammen med
andet (3,5 - 10:30 - 50% - 70'erne), og tallet 1 alene røres ikke.
Stemmeprøven kan nu komme fra interviewet: udklippet beskrives under "Svarene".

Bygget: hele bogen (jobbet `book` på køen `audio`,
`apps/worker/src/audio/book-voicing.ts`). Api'en
(`BookAudioService.start`) opretter én `queued`-række pr. kapitel i
`chapter_audio` og lægger jobbet i køen (job-id `book-audio-{bogId}`), når
bogen er betalt, har en stemme (`read_aloud`, og for Ida/Mads
`stock_voice`), og teksten er godkendt og låst. `start` kaldes ved
godkendelsen, i Stripe-webhooken og ved stemmevalget og er idempotent.
Workeren laver én klon for hele bogen (egen stemme) og læser kapitlerne op
ét ad gangen, afsnit for afsnit (`audioSegments`: titlen og hvert afsnit, et
afsnit over 9000 tegn deles ved en sætning), med `previous_text` og
`next_text`, så tonefaldet hænger sammen. Segmenterne sættes sammen med
ffmpeg til én mp3 pr. kapitel (`book-audio/{bogId}/chapters/{kapitelId}.mp3`)
med 0,9 sekunds stilhed efter titlen og 0,4 mellem afsnit,
og ordenes tider samles til kapitlet (`joinTimings`, `chapter_audio.words`).
Kapitler med lyd springes over, så et nyt forsøg fortsætter. Når alle
kapitler har lyd, får brugeren mailen "bogen er klar" (`sendBookMail`,
`ready`). En fejl i ét kapitel stopper ikke de næste. Efter sidste forsøg
bliver resten `failed`, og support får en mail. Hænger en bog, sætter "Prøv
oplæsningen igen" på kundens side i admin de fejlede kapitler i gang igen
(`POST /admin/books/:id/audio/retry`).
Lyden har sit eget loft: den forventede pris for bogens tegn × 1,2
(`audioBudget`, $0,30 pr. 1000 tegn). Et afvist kapitel hæver loftet med sin
længde, og hvert tryk på "Prøv oplæsningen igen" hæver det med hele bogen, så
fejlede forsøg ikke spærrer for resten. Prisen logges som `book_audio`, og
loftet på $15 pr. bog gælder kun teksten.

**Afviste afsnit** (bygget 26. dec. 2026): svarer ElevenLabs 403 med
`content_against_policy`, prøves afsnittet én gang uden teksten før og efter,
for det kan være naboen, der er problemet. Afvises det stadig, læses kapitlet
op uden afsnittet, rækken bliver `failed` med afsnittets id i
`blocked_paragraph_ids`, og resten af bogen læses færdig. Et ønske med
`audio_blocked` får AI'en til at foreslå en mildere tekst
(`ChapterRequestProcessor`), og skaberen får mailen `blocked`. På storyflowet
godkender skaberen forslaget, evt. rettet, så kun det afsnit ændres, og kapitlet
læses op igen, eller springer det over, så lyden uden afsnittet bruges
(`POST /books/:id/audio/:chapterId/blocked`). Afvises den nye tekst også
(`block_count` 2), får support en mail i stedet for et nyt forslag. Loftet hæves
med kapitlets længde for hver afvisning. Afvises alle afsnit i et kapitel med
flere, er det en almindelig fejl. En afvist titel udelades, og support får besked.

Loftet over køen (punkt 2) er `AUDIO_CONCURRENCY = 3`
(`setGlobalConcurrency`), og oprydningsjobbet (punkt 4,
`delete-orphan-clones` i retention) sletter hver time kloner over en time
gamle, hvis bog ikke har et lydjob i gang. Klonens navn er
`storvify-{bogId}-{tidspunkt}`, så alderen kan læses af navnet.
Api'en viser oplæsningen med `GET /books/:id/audio` (stemmen og hvert
kapitels status) og et kapitels lyd til afspilleren med
`GET /books/:id/audio/:chapterId` (signeret url, længde og ord; 404, før
kapitlet har lyd).

Ikke tjekket: om ElevenLabs-planen har et månedligt loft over nye stemmer.
Findes det, tæller hver klon med, og så er det loftet og ikke pladserne, der
begrænser. `GET /v1/user/subscription` viser det.

## Hvor Jev bruges

| Opgave | Type | Forventning |
| --- | --- | --- |
| Routing af ønsker i editoren | Valg | Stærk |
| Faktatjek pr. påstand | Ja/nej | Stærk |
| Tjek af udtrukne fakta mod svar | Ja/nej | Stærk |
| Tjek af opfølgende spørgsmål (allerede fortalt, går ud fra noget) | Ja/nej | God på det opdigtede interview, test på et rigtigt |
| Moderation | Ja/nej | Stærk |
| Emne dækket | Ja/nej | God, test på dansk |
| Svar konkret nok | Score | God, test på dansk |
| Næste emne | Valg | God, test på dansk |
| Gentagelse mellem afsnit | Ja/nej | God |
| Tjek af SoMe-udkast (reklame, pres, skriver selv, følsomt, opdigtede kunder) og valg af det bedste af tre bud (køberen stopper op; `draft-check.ts`, egen nøgle) | Ja/nej | Ikke testet på dansk endnu |
| Tone, fortællebue, helhed | Score | Ikke Jev: Opus eller brugeren |

SoMe-fotos: Claude Haiku (vision) beskriver nye fotos i biblioteket
(`photo_describe`) og ægthedstjekker Flux-redigeringer (`photo_authenticity`).
Flux (FLUX.2 [pro], Black Forest Labs) redigerer kun, når udkastet beder om
det. Fejler beskrivelsen, bliver fotoet i `describing`, til den, der uploadede,
skriver den i admin; workeren overskriver den ikke. Et foto markeret premium
står som `[premium]` i listen til Claude, som vælger det frem for andre, når
det passer lige så godt (`socialDraftsDaV9` og senere). Fra
`socialDraftsDaV10` må en overskrift have et linjeskift (`\n`), hvor den
naturligt deler sig; grafikken bryder der og ellers i lige lange linjer
(`text-wrap: balance`). Fra `socialDraftsDaV11` vælger Claude også logovariant
og elementer (`logoId`, `accentId`, `backdropId`); `brandFor` i
`packages/shared` afgør, hvad der står på pladserne. Fra `socialDraftsDaV12`
vælger Claude elementernes synlighed i faste trin (`accentLevel`,
`backdropLevel`: soft, medium eller strong). Fra `socialDraftsDaV13` har et
billede og en reel altid et foto, og prompten har en fast opskrift på et
opslag, der fanger (krog, én idé, konkret, opbygning pr. format). Se
`docs/superpowers/specs/2026-12-07-fotobibliotek-design.md`.

- `socialDraftDaV6` (`packages/prompts/src/social-draft.ts`): ét opslag om en
  idé fra editoren, jobbet `GENERATE_SINGLE_DRAFT` i `social-drafts`-køen.
  Deler systemteksten med `socialDraftsDaV13`; tre bud, `bestDraft`, foto og
  render som ugens udkast, men intet indsættes: resultatet er jobbets
  returværdi (beholdes 1 time). Prisen gemmes i `ai_usage` som
  `social_draft` uden bog.

## Før vi bygger på Jev: dansk-test

Jev er bedst på engelsk. I Bravy ramte den 98,5 % på engelsk og 71 % på dansk.

1. Tag ét rigtigt dansk interview, optaget og transskriberet med Scribe.
2. Lav 50-100 påstande med kendt svar: halvdelen sande, halvdelen forkerte
   (forkert årstal, forkert person, opdigtet episode). Første sæt ligger i
   `apps/worker/src/eval/facts-test-da.json` (68 påstande mod det opdigtede
   interview, hver mod ét svar, også sande fakta med forkert kilde). Et sæt
   fra et rigtigt Scribe-interview mangler.
   **Første måling (9. nov. 2026, `jev-1.14.0`,
   `pnpm -F @storvify/worker eval:facts`):** 67/68 rigtige, 0 forkerte og 1
   usikker (mellem 0,3 og 0,7) med både dansk og engelsk spørgsmål. Fakta-
   trinnet bruger det danske spørgsmål og samme funktion som scriptet. Alle forkerte påstande blev fanget, også forkert kilde. Jev skal
   have fortællerens navn i state: uden det var tre sande påstande om
   fortælleren usikre, fordi svarene er i første person. Prisen var ca. 11.000
   input-tokens for alle 68. På et rigtigt udtræk af samme interview (31
   fakta) gik 2 til "Skal tjekkes": et citat, hvor Jev var usikker (0,63),
   fordi et citats `value` er en overskrift og ikke en påstand, og ét, hvor
   citatet ikke stod ordret. Opdigtet og skrevet input, så det er ikke
   dansk-testen endnu.
3. Mål Jev på faktatjek og på "emne dækket". Prøv både dansk input og input
   oversat til engelsk først.
4. Under ca. 95 % på faktatjek: Haiku tager de opgaver i stedet.

Afklar også med TypeSafe: databehandleraftale og hvor data behandles
(interviews er personlige historier).

## Nøgler

Én `TYPESAFE_API_KEY` pr. miljø i Infisical. Fordelingen pr. trin kommer fra
`ai_usage`, ikke fra separate nøgler. Nøglen tilføjes i `.env.schema` i samme
ændring som det første Jev-kald.

`DEEPL_API_KEY` (DeepL Developer-plan på Arzonic ApS) ligger kun i api'ens
pick-liste. Nøglen har kun rettighederne `translate:text` og `usage:read`.
