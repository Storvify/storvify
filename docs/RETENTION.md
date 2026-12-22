# Data og levetid

Hvordan data i Storvify bliver til, lever og slettes. Folks livshistorier og
stemmer er det mest følsomme, vi har, så hvert stykke data har et formål, en
levetid og en mekanisme, der sletter det. Reglerne for rå lyd og sletning af
en bog står i detaljer i `docs/DOMAIN.md`; her er overblikket.

## Principper

- **Gem kun det, bogen eller kunden har brug for.** Når data har gjort sit
  arbejde, slettes det. Rå lyd er værdiløs, når den er skrevet ned og
  stemmeprøven er klippet ud.
- **Data følger bogen eller brugeren.** Alt om en bog hænger på `books.id`
  med `on delete cascade`, så én sletning af bogen tager resten med. Det, der
  hører til brugeren (stemmen, profilen, feedback), hænger på brugeren.
- **Afledt før rå.** Al AI kører på tekst, aldrig på lyd. Det, der kan
  laves igen fra noget, vi beholder, gemmes ikke længere end nødvendigt.
- **Soft delete, så purge.** En sletning skjuler data straks og fjerner det
  helt efter en frist, så en fejl kan nås at fortryde.
- **Tredjeparter får det mindst mulige.** Anthropic får tekst, ElevenLabs lyd
  og tekst til oplæsning, DeepL aldrig brugernes indhold.
- **Aldrig indhold i logs.** Logs og køjob indeholder id'er og tal, ikke svar,
  fakta eller tekst.

## Når der bygges noget nyt

Hver ny tabel, fil eller integration, der gemmer eller sender brugerdata,
svarer på fem spørgsmål i samme ændring og får en række i tabellen nedenfor:

1. Hvad er formålet?
2. Hvor længe skal det leve, og hvad udløser sletningen?
3. Følger det bogen eller brugeren (cascade), eller skal noget slette det?
4. Sendes det til en tredjepart, og hvad gemmer de?
5. Hvad skal ske med det, når teksten låses, eller bogen slettes?

## Bogens data

| Data | Hvor | Lever til | Slettes af | Bygget |
| --- | --- | --- | --- | --- |
| Rå lyd | Storage `audio` | Transskriberet, når brugeren har en stemmeprøve. Ellers senest 7 dage | Udklipsjobbet og transskriptionen; retention-jobbet hver time | Ja |
| Kladde af et svar (lyd, der ikke er gemt), og dele af en lang optagelse, der venter på at blive sendt | Kun på brugerens enhed: i webappen IndexedDB `storvify-drafts`, i mobilappen m4a-filer i appens dokumentmappe med en oversigt i AsyncStorage `storvify-recordings` (`apps/mobile/src/features/recording/drafts.ts`). En kladde sendes ingen steder hen; en del sendes til api'en som et svar | Kladden til svaret gemmes eller optages forfra, en del til api'en har den, højst 7 dage. Højst én kladde pr. bruger, bog og emne | Appen: ved gem, forfra og ny optagelse til samme emne, og en del, når api'en har den; ved logud og skift af bruger; ved opstart, når den er ældre end 7 dage. I mobilappen også en optagelse, appen blev lukket midt i, ved næste opstart | Ja |
| Kladde af et skrevet svar (tekst, der ikke er gemt) i interviewet, Fortæl mere, Fortæl frit og ønsket om en ændring i et kapitel | Kun på brugerens enhed: i webappen localStorage `storvify-text-draft:*`, i mobilappens interview og gennemlæsning AsyncStorage med samme præfiks (`apps/mobile/src/features/interview/text-drafts.ts`). Sendes ingen steder hen | Til svaret eller ønsket er sendt, højst 7 dage. Højst én pr. bruger, bog og emne (Fortæl frit er én, og hvert kapitels ønske er én) | Appen: ved gem eller send, når feltet tømmes, og når emnet springes over; ved logud og skift af bruger; ved opstart, når den er ældre end 7 dage | Ja |
| Svar og transskriptioner | `interview_messages` (med `edited_at`, når brugeren har rettet teksten, `question_index`, emnets hovedspørgsmål, svaret hører til, og `unclear_at`, et tidspunkt, når volapyk-tjekket ikke kunne læse svaret; nulstilles, når svaret rettes, og når bogen gøres klar igen) | Så længe bogen findes | Cascade, når bogen purges | Ja |
| Valg af ledetråd | `book_prompt_choices` (emne, formuleringens nøgle, livsfase). Intet indhold fra brugeren. Sendes ingen steder hen | Så længe bogen findes. Bruges til at vise samme spørgsmål igen og til at se, hvilke formuleringer der får folk til at fortælle mest. Skal ikke ryddes ved lås | Cascade, når bogen purges | Ja |
| Bogens emner | `book_setup_steps`, trinnet `topics` ("Hjælp mig på vej" eller "Jeg vælger selv" og emnernes nøgler). Intet indhold fra brugeren. Sendes ingen steder hen | Så længe bogen findes. Afgør, hvad interviewet spørger om, og gives til AI'en, når bogen skrives | Cascade, når bogen purges | Ja |
| Spørgsmål til hullerne i Fortæl frit | `memory_gaps` (status og op til fem korte spørgsmål, som AI'en har formuleret ud fra minderne, med om de er besvaret eller sprunget over). Minderne sendes til Anthropic (oversigt og spørgsmål) og TypeSafe (ja/nej pr. punkt), som de i forvejen gør til story bible | Så længe bogen findes. Har ingen værdi, når fakta er godkendt | Cascade, når bogen purges. Plan: ryddes ved lås | Ja |
| Opfølgende spørgsmål i interviewet | `topic_follow_ups` (emne, slags, spørgsmålet og dets ledetråde, om det er åbent, besvaret, afløst, meldt fra eller sorteret fra af Jev, og Jevs tre tal), `interview_messages.follow_up_id`. Bogens svar sendes efter hvert svar til Anthropic (Haiku skriver spørgsmålene) og TypeSafe (Jev tjekker dem), som de i forvejen gør til story bible. Ingen nye tredjeparter | Så længe bogen findes. Et besvaret spørgsmål er kontekst for sit svar. Åbne og afløste har ingen værdi, når fakta er godkendt | Cascade, når bogen purges. Plan: åbne og afløste ryddes ved lås | Ja |
| Meldinger om opfølgende spørgsmål ("Passer ikke?", M9) | `follow_up_reports` (spørgsmålet, hvem der meldte, grunden og, kun ved "Andet", en frivillig tekst med brugerens egne ord, samt admins vurdering, hvornår og af hvem). Vises kun i admin til moderering ("AI-spørgsmål"). Når staff åbner en melding, vises fortællerens svar under emnet fra før spørgsmålet; de hentes kun dér og vises ikke i listen eller logs. Sendes ingen steder hen | Så længe bogen findes. Bruges til at se, hvad AI'en spørger forkert om, og til testsager i evalen (#105) | Cascade med bogen, spørgsmålet og kontoen. Plan: ryddes ved lås sammen med åbne og afløste spørgsmål, når evalen har det, den skal bruge | Ja |
| Story bible | `story_bibles`, `story_facts` (inkl. andre svar om det samme med citat, spørgsmålet til brugeren og Jevs bud). Svarene sendes til Anthropic og TypeSafe som hidtil; ingen nye tredjeparter | Så længe bogen findes. Sandheden, bogen og rettelser bygger på | Cascade | Ja |
| Dispositionsforslag | `book_outlines.proposals` | De fravalgte forslag har ingen værdi, når teksten er låst | Plan: ryddes til det valgte ved lås | Nej |
| Skrivebrief | `book_writings.brief` | Bruges kun under skrivningen | Plan: ryddes ved lås | Nej |
| Kapitler | `book_chapters` | Så længe bogen findes | Cascade | Ja |
| Fund fra tjek | `book_chapters.issues` | Til fejlene er rettet og kvalitetskøen har set dem | Plan: ryddes ved lås | Nej |
| Ønsker om ændringer | `chapter_requests` (ønsket som tekst, det markerede afsnits id, forslaget og fundene) | Så længe bogen findes. Ønsket er kilde for de afsnit, der blev beholdt | Cascade med kapitlet og bogen | Ja |
| Lyd fra ønsker | Storage `audio`, `chapter_requests.audio_path` | Til den er transskriberet, senest 7 dage | Jobbet sletter den lige efter transskription. Retention-jobbet rydder hele bucket'en efter 7 dage | Ja |
| Optagelse, der ikke er sendt endnu, af stemmeprøven og af et ønske i gennemlæsningen | Kun på brugerens enhed: i webappen i hukommelsen, i mobilappen en m4a-fil i appens cache (`apps/mobile/src/features/recording/use-recorder.ts`). Sendes først, når brugeren gemmer stemmeprøven eller sender ønsket | Til den er sendt eller valgt fra | Mobilappen: når den er sendt, optages forfra, eller skærmen lukkes midt i optagelsen; stemmeprøven også, når skærmen lukkes bagefter. Resten ved næste opstart | Ja |
| Lyd fra diktering i skriv-svaret | Kun i hukommelsen: på enheden, til teksten er kommet tilbage, og i api'en under kaldet. I mobilappen er den imens en m4a-fil i appens cache. Sendes til ElevenLabs (Scribe), som lydsvarene i forvejen. Ingen nye tredjeparter | Til teksten er skrevet ned. Teksten gemmes først, når brugeren selv gemmer svaret | Gemmes ingen steder, så intet skal slette den. Mobilappen sletter filen i cachen som i rækken ovenfor | Ja |
| Pris pr. kald | `ai_usage` | Så længe bogen findes. Indeholder intet indhold. Kald uden bog (SoMe-udkast, `book_id` null) har intet om en bruger og bliver liggende til omkostningerne i admin (#107) | Cascade; kald uden bog: ingen sletning | Ja |
| Smagsprøvens lyd | Bucket `book-audio`, `audio_tracks` (lyd og tider pr. ord) | Så længe bogen findes | Rækkerne via cascade. Filerne af retention-jobbet, før bogen purges, og ellers når ingen række peger på dem (efter en time) | Ja |
| Kapitlernes lyd (hele bogen læst op) | Bucket `book-audio` (`{bogId}/chapters/{kapitelId}.mp3`), `chapter_audio` (lyd, tider pr. ord, fejlbesked) | Så længe bogen findes | Rækkerne via cascade. Filerne af retention-jobbet, før bogen purges, og ellers når ingen række peger på dem (efter en time) | Ja |
| Køb | `orders` (Stripes session-id eller, for et køb i mobilappen, PaymentIntent-id, butikken (Apple eller Google) og dens kvittering, ordrenummer, beløb, valuta, betalingsmetodens type, link til Stripes kvittering, betalt-tidspunkt, tidspunktet for afkaldet på fortrydelsesretten), `books.paid_at` | Så længe bogen findes. Kun typen af betalingsmetode (fx "card", "mobilepay"), ingen kortdata; kortdata og kvitteringer ligger hos Stripe | Cascade med bogen og kontoen. Afklares: bogføringslovens 5 år gælder Stripes data, ikke rækken | Ja |
| Salg meldt til Apple og Google | `store_reports` (butikken, slags, beløb, valuta, tidspunkt, butikkens kvittering, status, og id'er på ordren og refusionen). Intet navn, ingen mail og intet fra bogen. Meldes til Apple eller Google, når salget i mobilappen er betalt eller refunderet | Ikke besluttet. Meldingen er pligtig, så rækken overlever bogen og kontoen | Ordren og refusionen sættes til null, når de slettes. Rækken selv: plan | Nej: tabellen findes, men intet skriver til den endnu |
| Brugt kredit | `credit_entries` (forbrug: beløb, valuta, tildelingen og ordren) | Så længe kontoen findes | Cascade med kontoen. Ordren sættes til null, når bogen purges, så kreditten stadig er brugt. En reservation på et køb, der ikke blev betalt, slettes af webhooken | Ja |
| Slettet bog | `books.deleted_at` | 30 dage (`DELETED_BOOK_PURGE_DAYS`) | Retention-jobbet dagligt | Ja |
| Samtykke til markedsføring | `marketing_consents` (bogen, navnet på den, der gav samtykket, fx forælderen, hvad det dækker: bogens tekst, navnet, fotos og annoncer, hvornår, hvornår det blev trukket tilbage, og hvem af os der registrerede det). Sendes ingen steder hen | Så længe bogen findes. Et opslag med bogen udgives kun med et aktivt samtykke til bogens tekst | Cascade med bogen | Ja |
| Vores opslag om en bog | `posts` med `book_id` (tekst, mediets URL, tidspunkt, id'er hos Meta), filen i den offentlige bucket `social-media`. Tekst og medie sendes til Meta ved udgivelse, på den danske eller den engelske profil | Til bogen slettes eller samtykket trækkes tilbage | Workeren sletter et udgivet opslag hos Meta, rækken og filerne i `social-media` (som intet andet opslag bruger) hver time, når bogen ikke har et aktivt samtykke til bogens tekst, og straks når samtykket trækkes tilbage. Kan Meta ikke slette det, får vi besked i Google Chat og sletter det i hånden. Et opslag, der ikke er udgivet, bliver liggende, men kan ikke udgives. Et opslag, der ikke ligger hos Meta, kan vi også slette i admin (højreklik, Slet, eller en fravalgt udgave i editoren): rækken, den anden udgave og filerne i `social-media`, som intet andet opslag bruger (fotos i biblioteket og brand-elementer bliver) | Ja |
| Vores smag om opslag | `posts.liked`, `posts.feedback_reasons`, `posts.feedback_note`, `posts.feedback_at` ("Mere af det her", faste grunde til et afvist udkast og en fri note fra en af os). Vores egen vurdering, intet om kunderne. De seneste 20 sendes med opslagets tekst til Anthropic (ugens udkast) og TypeSafe (Jevs tjek); en bog med i teksten har et aktivt samtykke, ellers er opslaget slettet | Så længe opslaget findes. Fjernes i admin under "Det har AI'en lært" | Med opslaget, også når samtykket trækkes tilbage | Ja |
| Idébanken | `content_ideas` (vores idéer og evt. en anmeldelse eller et citat fra en kunde, uden navn medmindre der er samtykke, evt. bogen og hvem af os der skrev den). Nye idéer sendes til Anthropic med ugens udkast og ved Lav med AI i editoren | Til vi arkiverer eller sletter den. Følger bogen | Cascade med bogen | Ja |
| Tal for vores opslag | `post_metrics` (rækkevidde, visninger, likes, kommentarer, delinger og gemte pr. opslag og platform, og opslagets link). Kun samlede tal fra Meta, intet om personer. Ugens bedste opslag sendes som tal og links til vores Google Chat | Så længe opslaget findes | Rækken via cascade med opslaget | Ja |
| Kommentarer på vores opslag | `post_comments` (kommentarens id hos Meta, brugernavnet eller navnet på den, der skrev, teksten, tidspunktet, Claudes forslag til svar, vores svar og dets id hos Meta, status, og hvem af os der svarede eller lagde den væk). Hentes hvert kvarter fra Meta for opslag udgivet de seneste 30 dage. Kommentaren og opslagets tekst sendes til Anthropic for et forslag, aldrig navnet. Vores svar sendes til Meta og bliver offentligt under kommentaren, kun når en af os trykker "Svar" | Til vi har svaret eller lagt den væk, og derefter 90 dage (`POST_COMMENT_KEEP_DAYS`). Kommentarer, der aldrig håndteres, bliver liggende | Workeren rydder håndterede kommentarer ældre end 90 dage hvert kvarter. Cascade med opslaget. Den af os, der svarede, sættes til null ved sletning. Svaret hos Meta slettes ikke | Ja |
| Fotobiblioteket | `stock_photos` (sti i `social-media`, beskrivelse, mennesker ja/nej, kilde og link, status, hvem af os der uploadede) og redigerede fotos under `library-edits/` i `social-media`. Fotoet sendes til Anthropic (beskrivelse og ægthedstjek) og evt. Black Forest Labs (redigering). Fejler beskrivelsen, bliver fotoet i status `describing`, og den, der uploadede, kan skrive den selv i admin. Intet om kunderne | Til vi sletter det. Et foto i brug kan kun arkiveres | Ingen sletning; den af os, der uploadede, sættes til null ved sletning af kontoen. Åbent: et afvist eller ubrugt redigeret foto under `library-edits/` ryddes ikke op automatisk og bliver liggende | Ja |
| Logoer og grafiske elementer | `brand_assets` (sti i `social-media` under `brand/`, beskrivelse, baggrund, placering, status, hvem af os der uploadede). Vores egne filer. Filerne indgår i grafikken, der sendes til Meta, når et opslag udgives. Ingen persondata ud over `created_by` | Så længe vi bruger dem. Arkiveres i stedet for at slettes | Ingen sletning; den af os, der uploadede, sættes til null ved sletning af kontoen | Ja |

- Grafik fra et AI-forslag i editoren, der ikke gemmes, bliver liggende i
  `social-media` uden et opslag. Et forslag kan indeholde et uddrag fra en bog
  med samtykke; den grafik fjernes ikke, når samtykket trækkes tilbage,
  fordi oprydningen kun kender filer på opslag. Åbent. Idéens tekst ligger i
  jobbet i Redis i højst 1 time. Oprydning af forældreløse filer er ikke
  bygget.

## Brugerens data

| Data | Hvor | Lever til | Slettes af | Bygget |
| --- | --- | --- | --- | --- |
| Stemmeprøve (1-2 min) | Bucket `voice-samples`, `voices.sample_path`, klippet ud af lydsvarene (højst 120 sek.) eller guidet optagelse | Til bogen er læst op og genindspilningerne er brugt, 30 dage uden køb, til samtykke 2 trækkes tilbage, eller til kontoen slettes. Længere kun med opt-in | En ny prøve sletter den gamle. Ved sletning af kontoen: retention-jobbet sletter filer uden række efter en time. Resten: plan | Delvist: ny prøve og slettet konto |
| Stemmeklon | ElevenLabs | Kun under ét lydjob. Oprydningsjobbet sletter forældreløse efter en time | `finally` i lydjobbet + oprydningsjobbet `delete-orphan-clones` (hver time; kloner over en time gamle, hvis bog ikke har et lydjob i gang) | Nej |
| Samtykker | `profiles` (fortællingen og analyse), `voices` (stemmen) | Tidspunkt og tekstversion, så længe kontoen findes. Analyse: til brugeren siger nej | Cascade med kontoen. Et nej til analyse sætter tidspunkt og version til null | Stemmen: ja (`voices.consent_at`, `consent_version`). Analyse: ja (`profiles.analytics_consent_at`, `analytics_consent_version`). Fortællingen: ja (`profiles.story_consent_at`, `story_consent_version`) |
| Profil og konto | `profiles` (inkl. visning og `onboarded_at`, hvornår onboardingen i dashboardet blev gennemført eller sprunget over), Supabase Auth | Til brugeren sletter kontoen | Plan: sletning af konto, hvor der tages stilling til hver bog. Databasen afviser at slette en profil, der stadig er skaber af en bog (`books.creator_id` er `restrict`), også slettede bøger, til de er purget | Nej |
| Opslaget, brugeren kom fra | `profiles.source_post_id` (kun opslagets id). Sættes én gang, når en ny konto (under et døgn gammel) kommer fra et link i et af vores opslag, og kun hvis brugeren har sagt ja til markedsføringscookies på landingen. Bruges til at tælle køb pr. opslag i admin. Sendes ingen steder hen | Så længe kontoen findes. Overskrives aldrig | Cascade med kontoen. Sættes til null, hvis opslaget slettes | Ja |
| Profilbillede | Privat bucket `avatars` (`{brugerId}/{uuid}.jpg`, 512×512 JPEG skåret til i appen), `profiles.avatar_path`. Valgfrit, kun fra indstillinger. Vises kun for brugeren selv via en signeret URL (24 timer). Sendes ingen steder hen | Til brugeren fjerner eller skifter det, eller sletter kontoen | Api'en sletter filen ved fjern og skift. Rækken via cascade; filen af retention-jobbet, når ingen række peger på den (efter en time) | Ja |
| Invitationer til en bog | `book_invites` (den inviteredes mail for en mailinvitation, token, hvem der inviterede og sagde ja, tidspunkter). Adgangen selv er en række i `book_access` | Så længe bogen findes. Mailen sendes via Brevo; ingen nye tredjeparter | Cascade med bogen og med den, der inviterede. Den, der sagde ja, sættes til null ved sletning. Plan: slet mailen, når invitationen er brugt eller lukket | Delvist: gemmes, ingen sletning af mailen endnu |
| Gavebevis | `gift_cards` (modtagerens navn og mail, fra-navn, hilsen, levering, Stripes session-id, ordrenummer, beløb, betalingsmetodens type, link til Stripes kvittering, hvornår gaven første gang blev åbnet) | Så længe gaven kan indløses (3 år) eller bruges. Modtagerens mail bruges kun til at sende beviset og er tom for en print-gave. Kopien til køberen og tak-mailen ved indløsning går til køberens login-mail, som ikke gemmes i tabellen. Kortdata og kvitteringer ligger hos Stripe; mailene sendes via Brevo. Ingen nye tredjeparter. `opened_at` er kun et tidspunkt, målt i api'en, når siden for koden åbnes; ingen sporingspixel, IP eller enhed gemmes | Køberens og modtagerens konto sættes til null ved sletning, så gaven gælder stadig. Plan: slet eller anonymisér modtagerens mail og hilsen, når gaven er indløst eller udløbet | Delvist: gemmes, ingen sletning endnu |
| Kredit | `credit_entries` (tildelinger: beløb i øre, valuta, sidste dag og gavekortet). Kun tal og id'er. Sendes ingen steder hen, undtagen beløbet som en engangsrabat ("Din kredit") til Stripe ved et køb | Så længe kontoen findes. En udløbet tildeling tæller ikke, men bliver stående | Cascade med kontoen. Gavekortet sættes til null, hvis det slettes. Plan: ryd udløbne tildelinger uden forbrug | Delvist: gemmes, ingen oprydning |
| Gavekort udstedt fra admin | `gift_cards.issued_by` (den af os, der udstedte det), `issue_reason`, `cancelled_at`. Ellers samme felter som et købt, uden Stripe-session og beløb. En testbruger (grunden `test`) gemmes ikke særskilt; det udledes af gavekortet og loggen | Som et købt gavebevis. Testbrugeres data følger samme regler som alle andres og slettes ikke automatisk efter testen | Som et købt. Den, der udstedte det, sættes til null ved sletning; grunden bliver stående | Delvist: som et købt |
| Log over admin-handlinger | `admin_actions` (den af os, der gjorde det, handlingen, hvad den ramte (gavekort, sag, feedback, spørgsmål, melding eller Jevs grænser), kunden, når handlingen rammer en, grund og en fri note). Kun id'er, aldrig teksten i et svar eller et spørgsmål. At åbne og læse noget logges ikke. Sendes ingen steder hen | Så længe kunden findes. Til os selv ("hvem gjorde hvad i admin?") og til GDPR (vi ændrer i persondata). Noten kan nævne kunden, så skriv kun det nødvendige | Cascade med kunden. Den af os, der gjorde det, sættes til null ved sletning. Handlinger uden kunde: plan | Delvist |
| Refusioner | `refunds` (købet, beløb, valuta, grund, en fri note, status, hvem af os der anmodede og besluttede (sættes til null, når kontoen slettes), beslutningens note, Stripes refusions-id og fejlgrund). Kun id'er og beløb; beløb og vores id sendes til Stripe som metadata | Så længe købet findes. Noten kan nævne kunden, så skriv kun det nødvendige | Cascade med købet (fx når en slettet bog fjernes helt). Den af os, der anmodede eller besluttede, sættes til null ved sletning | Ja |
| Anonym smagsprøve | Supabase Auth | 30 dage uden konto | Plan | Nej |
| Feedback | `feedback`. Fra appen, eller oprettet af os ud fra en kundes besked i en sag (`source_message_id`, `created_by`). Teksten er rettet af os, så kun det brugbare er med. Kan arkiveres (`archived_at`); det skjuler den i admin, men sletter intet. Sendes ingen steder hen | Følger brugeren, eller beskeden den blev lavet ud fra | Cascade med brugeren og med beskeden. Den af os, der oprettede den, sættes til null ved sletning | Ja |
| Kontakthenvendelser | `contact_requests` | Ikke besluttet. Forslag: 12 måneder efter sidste svar | Plan | Nej |
| Tråde med kunder | `support_threads` | Følger brugeren, henvendelsen eller feedbacken. Tråde fra en mail uden bruger: ikke besluttet. Forslag: 12 måneder efter sidste besked | Cascade; tråde uden bruger: Plan | Delvist |
| Beskeder i tråde (ind og ud, hele teksten og HTML) | `support_messages` | Følger tråden | Cascade | Ja |
| Vedhæftninger i sager (billeder og PDF fra kunden, billeder fra os i admin) | `support_attachments`, Storage `support-attachments`. Vores billeder sendes også med mailen via Brevo | Følger tråden. En fil, hvis besked aldrig blev sendt: 24 timer | Cascade tager rækken; retention-jobbet sletter rækker uden besked efter 24 timer og filer uden række efter en time | Ja |

## Drift

| Data | Lever til | Bemærkning |
| --- | --- | --- |
| Faste udgifter | `fixed_costs`: navn, beløb pr. måned og hvem fra staff, der sidst rettede (sættes til null, når kontoen slettes). Så længe vi bruger dem; slettes i admin | Intet om kunderne (#107) |
| Omkostningernes startdato | `cost_settings`: datoen, omkostningerne tæller fra, og hvem fra staff, der satte den (sættes til null, når kontoen slettes). Den nyeste række gælder; de gamle bliver liggende som historik | Intet om kunderne (#107) |
| Jevs grænser for opfølgende spørgsmål | `follow_up_thresholds`: tre tal, hvornår og hvem fra staff (sættes til null, når kontoen slettes). Så længe vi bruger dem; rækkerne er loggen over ændringer | Intet indhold fra brugerne (#104) |
| Køjob (Redis) | Gennemførte job fjernes straks (`removeOnComplete`) | Fejlede job bliver liggende. Plan: `removeOnFail` efter 7 dage. Job indeholder kun id'er |
| Logs | Coolifys rotation | Kun id'er og tal |
| Fejl i Sentry | Sentrys opbevaring. Afklares: hvor mange dage på vores plan | Kun fejlbesked og stacktrace fra api, worker, app og mobilappen i produktion. Ingen bodies, headers, cookies, brugeroplysninger, lokale variabler, AI-prompts, kødata eller breadcrumbs (`SENTRY_OPTIONS` i `packages/shared/src/sentry.ts`). En fejlbesked kan stadig indeholde det, koden selv har skrevet i den, så skriv kun id'er i fejlbeskeder |
| Backups | Supabases rotation | Slettet data ligger i backups til de roterer. Skal stå i privatlivspolitikken |

## Tredjeparter

| Hvem | Får | Skal afklares |
| --- | --- | --- |
| Anthropic | Svar, fakta og bogens tekst. Til ugens udkast til opslag kun titel og et uddrag af bøger med et aktivt samtykke til bogens tekst i `marketing_consents`, og de nye idéer i `content_ideas`. Kommentarer på vores opslag med opslagets tekst, uden navnet på den, der skrev | Træner ikke på API-data (Commercial Terms). Gemmer som standard ikke prompts og svar, undtagen markeret indhold (op til 2 år). Opus 5.5 og Haiku 5.5 er ikke "Covered Models" med 30 dages opbevaring. Afklares: databehandleraftalen, og om nul-opbevaring er relevant |
| ElevenLabs | Rå lyd (transskription), tekst og stemmeprøve til oplæsning (stemmeprøven er højst 120 sek., aldrig hele svar). Til lyd-reels kun et opdigtet uddrag, læst med en af vores faste stemmer (`ida`, `mads`), aldrig en kundes stemme | Træner som standard, indtil "Data use" fravælges på kontoen. EU-vilkår §4(h) forbyder art. 9-data "except as permitted by applicable law", og samtykke 1 er grundlaget. DPA gælder automatisk på betalte planer, når kontoen står i virksomhedens navn. Overførsel: EU-US DPF eller SCC. Afklares skriftligt: dækker fravalget API'en, hvornår slettes prøver efter `DELETE` af en klon, og gælder "op til 3 år" for stemmedata, når de er databehandler |
| Stripe | Bogens id, brugerens id, ordrens id, brugerens login-mail (til kvitteringen ved betaling i appen), betalingen og den kredit, der trækkes fra, som en kupon. Kortet indtaster brugeren i Stripes felter (iframe) på betalingssiden, hvor Stripe.js kører; kun dér. Smagsprøven åbner forbindelsen til Stripe i forvejen (preconnect), så Stripe ser brugerens IP-adresse, også hos dem, der ikke køber; intet script og ingen cookies | Databehandleraftale og opbevaring af betalingsdata (bogføring). Ingen indhold fra bogen sendes |
| Black Forest Labs (Flux) | Et foto fra vores bibliotek og en kort instruks på engelsk, når Claude beder om en redigering. Aldrig noget om kunderne. EU-endpointet | Ingen persondata. Afklares: opbevaring hos dem |
| TypeSafe (Jev) | Påstande og fakta med de svar, de bygger på, punkter fra minderne med de minder, de nævnes i, og hvert svar for sig i volapyk-tjekket før fakta. Teksten i hvert AI-udkast til et opslag, som kan indeholde et uddrag fra en bog med samtykke (egen nøgle) | Databehandleraftale og hvor data behandles (`docs/BOOK_PIPELINE.md`) |
| Meta (Facebook og Instagram) | Vores egne opslag: tekst og medie, udgivet offentligt på Storvifys danske eller engelske side og konto. Om en bog kun med et aktivt samtykke i `marketing_consents`. Vi henter kommentarer på vores opslag (de seneste 30 dage) og sender vores svar, når en af os har godkendt det | Opslaget er offentligt og ligger hos Meta, til vi sletter det. Workeren sletter det, når samtykket trækkes tilbage eller bogen slettes |
| Meta Pixel og Conversions API | Kun på landingen og kun efter et ja til markedsføringscookies: sidevisninger, produktsider og klik videre til gavekøb eller ny konto, med sidens adresse (uden query), IP-adresse, browser og Metas egne cookie-id'er (`_fbp`, `_fbc`). Aldrig mail, navn eller noget fra appen. Valget gemmes i cookien `sv_marketing` i et halvt år; et nej fjerner `_fbp`, `_fbc` og `sv_post`. Efter et ja gemmes id'et på opslaget, man kom fra (`utm_content`), i vores egen cookie `sv_post` i 30 dage og sendes med til appen (`?post=`), hvor det gemmes på kontoen. Meta får ikke opslagets id | Metas egne vilkår for Business Tools. Afklares: hvor længe Meta gemmer hændelserne |
| Google Chat | Opslagets id, tidspunkt og Metas fejlbesked, når et opslag ikke kunne udgives, og opslagets id, profil og link, når et opslag om en bog uden samtykke ikke kunne slettes hos Meta. Aldrig opslagets tekst | Ingen brugerdata |
| DeepL | Kun vores egne tekster | Må aldrig få brugernes indhold på Developer-planen |
| Brevo | Udgående: vores svar fra admin og bekræftelsen på en ny sag, med modtagerens mail, emne, tekst (ren tekst), link til sagen og de billeder, vi selv vedhæfter i admin (JPG og PNG) | Gemmer sendte mails i sin transaktionslog. Afklares: hvor længe, databehandleraftalen, og om loggen kan slås fra eller forkortes |
| Sentry | Fejlbesked og stacktrace fra api, worker, app og mobilappen (browserens fejl kommer med appens bundlede SDK, intet eksternt script). Data ligger i EU (`ingest.de.sentry.io`). Sentrys dataskrubning og fjernelse af IP-adresser er slået til på hele organisationen | Databehandleraftalen |
| PostHog | Landingen, uden samtykke og uden cookies: sidevisninger på markedsføringssiderne (sti, utm-parametre, henvisning) og IP-adresse og browser, som PostHog hasher til et dagligt id. Intet gemmes i browseren. Appen, kun med samtykke 3: sidevisninger, klik med maskeret tekst og attributter, heatmaps og web vitals i appen (rutens mønster, uden koder, tokens og henvisninger) og bogens trin fra api'en, knyttet til profil-id'et. Intet af det, brugeren fortæller. Api'en og workeren læser kun samlede tal tilbage (besøgende pr. opslag ud fra `utm_content`). Data ligger i EU (`eu.i.posthog.com`), og SDK'en er bundlet, så intet script hentes udefra | Hændelser gemmes i 1 år (gratisplanen, loftet forbrug). Afklares: databehandleraftalen, og at en persons hændelser slettes i PostHog, når kontoen slettes eller samtykket trækkes tilbage. Landingens måling står i privatlivspolitikken ("Cookies") med legitim interesse som grundlag |
| Cloudflare | Indgående: mails til support@storvify.com (Email Routing og Workeren i apps/mail), inkl. tekst og HTML. Testpersoners mail i Access-politikken "Testpersoner", så de kommer gennem Access, mens appen er låst | Workeren sender videre til api'en og gemmer ikke selv. En testpersons mail står i politikken, til testgavekortet annulleres. Plan: fjern den også, når testgavekortet udløber, og når kontoen slettes. Afklares: om Cloudflare logger indholdet, hvor længe en mail ligger i Workerens kø ved fejl, og databehandleraftalen |

## Når teksten låses

Låsen er det naturlige sted at rydde op i det, der kun var til for at skrive
bogen: fravalgte dispositionsforslag, skrivebriefen og fundene fra tjek.
Svar, story bible og kapitler bliver, fordi rettelser efter låsen og
genindspilning bygger på dem.

## Udfasning i skema og kode

Det, der er udfaset, men ikke fjernet endnu. Udvid først og træk sammen
bagefter (PROJECT.md): en kolonne fjernes mindst ét deploy efter den kode,
der holdt op med at bruge den. Et punkt slettes her i samme commit, som
fjerner det.

| Hvad | Hvorfor | Hvornår |
| --- | --- | --- |
| `books.setup_step` | Næste trin udledes af `book_setup_steps` | Næste migration |
| `'voice'` i `book_setup_steps` | Trinnet er udgået | Samme migration |
| `books.code` nullable | Alle bøger har fået en kode i migration 0031, og nye får én ved oprettelsen. Skal være `not null` | Næste migration, efter 0031 er deployet |
| `generation_jobs` | Bruges ikke; hvert trin har sin egen status | Sammen med status-tabellerne nedenfor |
| `story_bibles`, `book_outlines`, `book_writings` | Samme mønster tre gange. Måske én tabel med ét trin pr. række | Når fase 5-6 viser, om mønsteret passer |
| `books.status` (stillads) | Sættes ikke; bogkortet viser derfor "Klar til første samtale" for alle | Når bogkortet bruger `progress` og `flow` |
| `chapter-writer` v1 | Aldrig brugt af en bog | Nu |
| `ANTHROPIC_MODEL` | Bruges ikke; modellen står i koden pr. opgave. Fjernet fra `.env.schema` og workerens pick-liste 9. dec. 2026 | Nu, i Infisical (Development og Production) |
| `support_replies` | Afløst af `support_threads` og `support_messages`; migration 0023 flyttede rækkerne | Næste migration efter deploy |
| `contact_requests.number`, `read_at`, `handled_at` | Sagsnummer og status ligger nu på tråden | Samme migration |
