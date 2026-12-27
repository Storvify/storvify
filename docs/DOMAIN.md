# Domæne

Forretningsregler for bøger, betaling, gaver og abonnement. AI-pipelinen står i
`docs/BOOK_PIPELINE.md`.

## Bogens livscyklus

Målflowet for `books.status`:

```
draft → preview_interview → preview_writing → preview_ready → awaiting_payment
      → interviewing → facts_review → outline_review → writing → text_review
      → voice_setup → voicing → ready
```

Alt før `awaiting_payment` er smagsprøven (se nedenfor).

`packages/shared/src/status.ts` har i dag en forenklet stillads-version
(`draft, interviewing, writing, editing, generating_audio, ready, failed`). Den
erstattes af målflowet, når pipelinen bygges (#16). Skemaet i `shared` er
sandheden for typerne. Ret begge steder i samme ændring.

## Regler

- **Stripe-webhooks er eneste sandhed for betaling**, aldrig frontend.
- **Før betaling:** interviewet, story bible, disposition og kapitel 1. De
  øvrige kapitler, gennemlæsningen og ønskerne kommer efter betaling (se
  "Smagsprøve og betaling").
- **AI må kun skrive ud fra den godkendte story bible.** Ingen opdigtede fakta
  om rigtige personer.
- **Tekst låses før lyd.** Lyd er dyr og langsom og må ikke genereres om ved
  hver rettelse (fx 3 gratis genindspilninger af et kapitel). Eneste undtagelse:
  et afsnit, ElevenLabs ikke vil læse op, kan skaberen ændre i den låste bog
  (docs/BOOK_PIPELINE.md, "Oplæsning").
- **Hvert trin har status**, så det kan fejle og genstartes uden at miste
  betaling eller tidligere arbejde.
- **Prompts versioneres**, og hver bog gemmer hvilken version der blev brugt
  (`books.prompt_version`).
- **Fortællingen og stemmen kræver hvert sit samtykke.** Se "Samtykke".
- **Stemme behandles som biometrisk data (GDPR art. 9):** eksplicit samtykke,
  kun egen stemme. En klon hos ElevenLabs lever kun, mens der laves lyd. Se
  "Stemmen".
- **RLS på `books` og `book_assets` styres via `book_access`.**
- **Rå lyd lever kun, til den er brugt.** Se "Rå lyd" nedenfor.
- **Én Postgres-funktion `can_hold_more_books(user_id)`** bruges overalt: ved
  køb, aktivering og visning.

## Smagsprøve

Brugeren skal opleve produktet, før de betaler, men gratis brugere må koste
mindst muligt. Vi sparer på omfanget, ikke på kvaliteten: smagsprøven bruger
samme modeller og prompts som en betalt bog, ellers viser den ikke det, kunden
køber.

Indhold:

1. En interviewblok om ét emne (fx barndom), ca. 15-20 minutter.
2. Kapitel 1, skrevet ud fra en lille story bible, der kun dækker blokken.
   Faktatjekket kører som normalt.
3. 30-60 sekunders oplæsning af kapitlets begyndelse med brugerens egen stemme.

Regler:

- **Start uden konto.** Brugeren starter som anonym Supabase-bruger med
  Cloudflare Turnstile. Konto kræves, før kapitel 1 skrives ("Hvor skal vi
  sende dit kapitel?"). Den anonyme bruger knyttes til kontoen, så svarene
  følger med.
- **Anonyme brugere, der ikke opretter konto, slettes med deres data efter 30
  dage.**
- **Én smagsprøve pr. konto.** En gavemodtager har en betalt bog og springer
  smagsprøvens grænser over.
- **Loft over interviewblokken:** maks antal svar og minutter lyd.
- **Hårdt loft i `ai_usage` pr. smagsprøve** (fx $1,50). Rammes det, stopper
  AI-kaldene.
- **Loft pr. konto i api'en** (bygget 13. dec. 2026): højst 20 nye bøger pr.
  døgn, også når de slettes igen (`BOOKS_PER_DAY`), 60 dikteringer i timen på
  tværs af bøgerne (`DICTATIONS_PER_HOUR`) og 20 invitationsmails pr. døgn
  (`EMAIL_INVITES_PER_DAY`). Over loftet svarer api'en 429, og appen viser sin
  almindelige fejl. Tallene ligger langt over det højeste, vi har set i prod
  (10 bøger, 3 dikteringer og 1 invitation). Lydsvar og stemmeprøver har
  intet eget loft: de holdes nede af loftet pr. bog i workeren.
- **Kapitlet kan læses, ikke laves om.** Ingen PDF eller download før betaling.
- **Stemmen kræver eksplicit samtykke**, også i smagsprøven. Køber brugeren
  ikke inden for 30 dage, slettes stemmeprøven.
- **Intet smides væk ved køb.** Interviewblokken, kapitel 1 og stemmen genbruges
  i den betalte bog. Kapitel 1 skrives kun om, hvis den valgte disposition ikke
  starter med blokkens emne.

Forventet pris pr. smagsprøve ca. $0,60-0,85 (4-6 kr.), hvoraf stemmen er
halvdelen. Udregning i `docs/BOOK_PIPELINE.md`.

## Smagsprøve og betaling

Besluttet 15. nov. 2026 og bygget samme dag: betalingsmuren står efter
kapitel 1. Før stod den efter gennemlæsningen (10. nov.), og en bruger, der
ikke købte, havde kostet en hel bog i AI. Interviewet er stadig helt før
købet, så kapitel 1 skrives med hele story bible og dispositionen og har
samme kvalitet som i den færdige bog. Smagsprøven ovenfor med én
interviewblok er ikke bygget.

- **Kapitel 1 skrives før købet, resten efter.** Workeren stopper efter
  kapitel 1, når bogen ikke er betalt (`writing.processor.ts`), og
  `book_writings.status` står på `writing`, til webhooken starter resten
  (`BooksService.continueWriting`). Før købet giver api'en kun kapitel 1
  (`GET /books/:id/chapters`), og ønsker og godkendelse afvises.
- **Det, kunden ser, er det, de får.** Kapitel 1 er låst i helhedslæsningen
  (`book-read` v2): AI'en retter de andre kapitler i stedet, og koden smider
  rettelser til kapitel 1 væk. Kun brugerens egne ønsker i gennemlæsningen
  efter købet kan ændre det. Oplæsningen af hele bogen (#19) skal bruge samme
  stemmeprøve og indstillinger som teaseren.
- **Smagsprøven er kun begyndelsen af kapitel 1** (`teaserText`, ca. 480
  tegn, den samme tekst, der læses op), og teksten toner ud mod købet
  (besluttet 23. nov. 2026; før kunne hele kapitel 1 læses). Sidetallet i
  købsboksen følger bogtypen (`bookPages`), fordi resten ikke er skrevet
  endnu.

- **Brugeren hører begyndelsen af kapitel 1**, ca. 35 sekunder
  (`teaserText`, `TEASER_MAX_CHARS`), med egen stemme, hvis de har indtalt en
  stemmeprøve, ellers med en af Storvifys stemmer. De kan skifte stemme. Hver
  stemme laves én gang pr. bog og gemmes.
- **Stemmen vælges i købsboksen** (bygget 14. nov. 2026): Ida, Mads eller
  "Din stemme". Valget kan skiftes frit og gemmes først ved købet
  (`books.read_aloud`: `voice` for egen stemme, `text` for Ida eller Mads;
  hvilken af dem står i `books.stock_voice`, og uden den bruges Ida).
  Egen stemme kræver samtykke 2 og en stemmeprøve, som gøres klar i boksen.
- **Betaling med kredit og Stripe Checkout.** Prisen er én Stripe-pris
  (`STRIPE_PRICE_ID`), og beløbet vises, som Stripe har det. Brugerens
  kredit trækkes fra (se "Kredit"). "Køb bogen" på smagsprøven gemmer
  stemmen og går til betalingssiden (`/books/:id/buy`, designet "Smagsprøve
  og køb", Betaling), hvor længden vælges (kun hvis der er mere end én). Har
  brugeren kredit, står den i en boks med kontakten "Brug gavekortet", som
  brugeren selv slår til; ellers betales hele prisen, og kreditten bliver
  stående (`useCredit: false`, standard i api'en er `true` for ældre apps).
  Apple Pay og Google Pay står over kortfelterne, når browseren har dem. Dækker kreditten hele prisen, er knappen "Køb bogen
  med gavekortet", og bogen er betalt med det samme uden Stripe.
- **Fortrydelsesret.** Bogen er digitalt indhold, så fortrydelsesretten
  bortfalder, når skrivningen går i gang, men kun med brugerens udtrykkelige
  samtykke (forbrugeraftaleloven § 18, stk. 2, nr. 13). Over betalingen står en
  tekst om, at bogen går i gang med det samme, og at fortrydelsesretten så
  bortfalder; der er intet flueben, så at betale (knappen, Apple Pay eller
  Google Pay) er samtykket. Besluttet 21. dec. 2026 af Marc; om en tekst uden
  flueben er nok som udtrykkeligt samtykke, er ikke afklaret. Tidspunktet gemmes i
  `orders.withdrawal_waived_at`: ved kortbetaling lige før Stripe bekræfter
  (`POST /books/:id/sample/checkout/waive-withdrawal`, fordi ordren oprettes,
  når siden åbner), ved gavekort i selve købet (`waiveWithdrawal`). Linket
  "Læs om fortrydelsesretten" i teksten åbner vilkårene ved afsnittet
  Fortrydelsesret (14 dage, hvornår den bortfalder, hvordan man fortryder;
  `legal.ts`). Ikke juridisk tjekket endnu.
- **Ordrebekræftelse.** Når bogen er betalt (webhooken eller kreditten),
  lægger api'en jobbet `order-paid` i køen `orders` (job-id pr. ordre), og
  workeren sender en mail på brugerens sprog med ordrenummer, bog, sider,
  beløb og moms, afkaldet på fortrydelsesretten med tidspunkt og sælgeren
  (`orderMail` i `@storvify/shared`). Det er bekræftelsen på et varigt
  medium, loven kræver.
  Ellers betales resten på siden med Stripes Payment Element (Checkout
  Sessions med `ui_mode: 'elements'`); en ny længde giver en ny session. En
  ældre app uden `embedded` sendes stadig til Stripes egen side. I begge
  tilfælde sætter webhooken (`checkout.session.completed`) `orders.paid_at`
  og `books.paid_at`. Kun den markerer en kortbetaling betalt. Mobilappen
  bruger en PaymentIntent (se "Køb i mobilappen").
- **Betalt hos Stripe, før webhooken er kommet.** Har Stripe gennemført en
  session for bogen (`status: complete`), uden at webhooken har markeret den
  betalt, sender smagsprøven `paymentPending`, og smagsprøven går til
  overblikket med takken (`?paid=1`) og venter i stedet for købet, også når bogen åbnes igen fra biblioteket
  (`sample/payment-pending.ts`). Det markerer ikke bogen betalt. Besluttet
  21. dec. 2026.
- **"Ordrer og gaver"** (`/orders`) viser brugerens betalte køb af bøger og
  gavekort i én liste med det beløb, Stripe opkrævede (`orders.amount`,
  `gift_cards.amount`). Se "Ordrer og gaver" nedenfor.
- **Efter købet** skrives resten (trinnet `writing`), og brugeren læser
  bogen og godkender den (`review`). Godkendelsen låser teksten, og så læses
  hele bogen op med den valgte stemme (`voicing`, vores tur). Bogen er klar
  (`ready`), når alle kapitler har lyd. Mailen kommer, når bogen er skrevet.
  Hele bogen klones først nu; teaseren før købet er uændret. Oplæsningen
  starter kun, når bogen er betalt, har en stemme, og teksten er låst. En bog
  købt før lydbøgerne (ingen rækker i `chapter_audio`) er klar uden lydbog.
- **Gavemodtagere betaler med kredit:** en indløst gave giver kredit (se
  "Kredit"), og modtageren køber bogen på smagsprøven som alle andre. Kapitel
  1 skrives før købet, også for dem, fordi længden vælges ved købet.
- **Ikke bygget:** PDF, download og deling.

## Køb i mobilappen

Besluttet og bygget 22. dec. 2026 (#39). Ikke udgivet endnu: det venter på
Apples tilladelse og Googles program (`docs/DEPLOYMENT.md`, "Køb i
mobilappen").

- **Stripes ark i appen,** ikke Apples og Googles egen betaling: MobilePay,
  kort og Google Pay i et ark i bunden af skærmen. Det koster 10 % til butikken i
  stedet for 15 %, og et gavekort kan dække en del af prisen. Apple Pay kommer
  først med, når Apple har svaret på, om det må bruges til digitalt indhold.
- **Aldrig et link til web,** og appen nævner ikke, at man kan købe dér.
- **Kun Danmark først.** Apples regler gælder EU, og MobilePay i Stripe gælder
  kun Danmark og Finland.
- **Gavekøb og abonnement er ikke med.** Appen har intet gavekøb i dag, og
  MobilePay i Stripe kan ikke gentagne betalinger.
- **Forløbet:** "Køb bogen" på smagsprøven åbner betalingsskærmen med længde,
  gavekort, pris med moms og teksten om fortrydelsesret, som på web. Dækker
  gavekortet det hele, er bogen betalt med det samme, og intet meldes til
  butikken. Ellers viser "Betal" først butikkens egen besked om, at man handler
  med Storvify, og så Stripes ark. At trykke "Betal" er samtykket til, at
  fortrydelsesretten bortfalder (`waiveWithdrawal`).
- **Betalt** er bogen først, når webhooken siger det
  (`payment_intent.succeeded`), aldrig når appens ark siger det. Ordren har en
  PaymentIntent (`orders.stripe_payment_intent_id`) i stedet for en
  Checkout-session.
- **Et opgivet køb med gavekort** giver kreditten fri efter 31 minutter, næste
  gang smagsprøven eller et køb åbnes. Et nyt køb af samme bog annullerer det
  gamle først; er det gamle betalt, svarer api'en 409.
- **Under 18 på iPhone** kan ikke betale i appen, kun bede en voksen betale
  ("En voksen betaler" nedenfor) eller bruge et gavekort, der dækker hele bogen.
  Prisen vises, men i stedet for "Betal" står, at man skal være 18. Apple kræver
  en forældrespærring for yngre, men kun hvis de får betalingen tilbudt. Api'en
  afviser det også (`isAdult`). Google har ikke kravet.
- **Ældre iPhones:** kan butikkens besked ikke vises, er knappen erstattet af en
  tekst om at opdatere.

### En voksen betaler

En skaber under 18 kan bede en voksen betale for bogen, på web og i mobilappen
(`apps/api/src/payers`, tabellen `book_payers`).

- **Den unge** vælger længden på betalingssiden og skriver den voksnes mail.
  Længden ligger fast i anmodningen. Imens er den unges egen betaling skjult, til
  anmodningen trækkes tilbage, eller den voksne siger nej. Højst 5 mails i
  døgnet, og én åben anmodning pr. bog.
- **Den voksne** åbner linket (`/pay/:token`), logger ind eller opretter en konto
  og betaler på `/books/:id/pay` eller i mobilappen. Er kontoens bekræftede mail
  den, der blev skrevet til, står bogen også på forsiden uden linket.
- **Den voksne skal være 18** efter fødselsdatoen på profilen. Den er selvoplyst.
- **Den voksne kan ikke læse med.** De ser titel, omslagets farve, længde, pris og
  den unges navn, og får ingen række i `book_access`. Vil den unge dele bogen, er
  det en almindelig invitation.
- **Betalingen** går gennem de samme kald som skaberens eget køb. Api'en bruger
  anmodningens længde og aldrig kredit fra den voksnes gavekort. Ordren er den
  voksnes, og de får ordrebekræftelsen. Den unge får en mail om, at bogen er låst
  op.
- **Linket** virker i 30 dage (`PAYER_REQUEST_DAYS`) og for én konto.

### Melding til butikkerne

Salget er pligtigt at melde: til Google inden 24 timer, til Apple senest 15 dage
efter månedens udgang. Api'en skriver en række i `store_reports` i samme
transaktion, som markerer købet betalt eller refunderet, og workeren sender de
ventende hvert 10. minut (`apps/worker/src/store-reports`).

- **Meldes:** salget, hver refusion (også delvise) og, kun til Apple, en
  kvittering, der ikke blev til et køb inden et døgn.
- **Beløbet** er det, Stripe opkrævede. Kredit fra et gavekort er ikke med.
- **Fejler en melding,** bliver den liggende med fejlen i `error` og prøves
  igen. Bogen er betalt uanset. Jobbet fejler, så Sentry giver besked.
- **Uden kvittering** (iPhones før iOS 27.2) får salget status `manual` og skal
  meldes til Apple i hånden hver måned:

```sql
select id, kind, amount, currency, occurred_at from store_reports
where status = 'manual'
order by occurred_at;
```

## Sider og pris

Besluttet 14. nov. 2026. Bygget samme dag, undtagen det under "Åbent".

- **En bog er mindst 10 sider** (2.500 ord, `WORDS_PER_PAGE` = 250). Derfor
  findes minimummet for indhold: 45 minutters fortælling i Fortæl frit
  (`FREE_TALK_MINIMUM_MINUTES`) og 70 % fuld i interviewet (`enoughForBook`).
  Begge kommer fra ét regnestykke (bygget): 4,5 minutter pr. side
  (`bookMinutes`), i interviewet delt ligeligt på emnerne
  (`topicEnoughMinutes`), så få emner kræver mere under hvert og mange mindre.
- **Bogtypen bestemmer længden** (`TARGET_WORDS`, `bookPages`): 10 sider,
  Livshistorie 20.
- **Skrivningen sigter over længden** (`writingWords`), så kapitler i bunden
  af tolerancen på 15 % stadig giver hele sidetallet. En bog på 10 sider
  skrives til ca. 2.940 ord og lander mellem 10 og 13½ side. Det holder kun,
  når alle kapitler består længdetjekket; Opus retter dem, der ikke gør.
- **Brugeren får at vide, hvor mange sider bogen blev**, før købet, på
  smagsprøven og i købsboksen (`BookSample.pages`, talt pr. kapitel som i
  gennemlæsningen).
- **Over 10 sider koster bogen mere.** Grundprisen (`STRIPE_PRICE_ID`) dækker
  10 sider. Siderne derover koster i trin (`PAGE_STEPS` i
  `@storvify/shared`): 5 sider 29 kr., 10 sider 49 kr., altid
  den billigste kombination (`extraPagesPrice`). Livshistorie koster
  grundprisen plus 49 kr. Prisen følger bogtypens sidetal, ikke det skrevne,
  så en bog, der blev en side længere, ikke koster mere. I Stripe Checkout er
  det en linje mere ("10 sider mere") med beløbet fra koden; der er ingen
  Stripe-pris pr. trin. Prissiden på landingen bruger samme trin.

- **Længden vælges ved købet** (besluttet og bygget i api'en 23. nov. 2026,
  afløser beslutningen 15. nov.). Smagsprøven anbefaler den længde,
  materialet kan bære (`recommendedPages`, `BookSample.recommendedPages`): det
  største sidetal i trin på 5 sider, hvor bogen er helt fuld (`bookFill`),
  mindst bogtypens og højst 15 sider mere (`MAX_EXTRA_PAGES`). Hvert emne
  tæller højst med sit mål ved det sidetal (`topicEnoughMinutes`), så flere
  sider kræver mere om alle emner, og ekstra minutter om ét emne giver ikke
  flere sider (besluttet 2. dec. 2026, #127). Fortæl frit er ét emne med alle
  minderne, så dér er det stadig alt fortalt delt med 4,5. Brugeren kan vælge
  mellem bogtypens længde og den anbefalede i trin på 5 (`isPageChoice`), fx
  skrive den ned til det, gavekortet dækker. Prisen er grundprisen plus
  trinene over 10 sider (`pagesPrice`). Købet sender længden (`pages`); uden
  den købes bogtypens (ældre apps). Den valgte længde gemmes som
  `books.extra_pages`, når bogen er betalt (via Stripe-sessionens metadata
  eller med det samme ved kredit), og resten af bogen skrives til den.
  Kapitel 1 er skrevet før købet og bliver, som det er. Valget står på
  betalingssiden.

Åbent:

- AI'en vurderer ikke selv længden endnu; anbefalingen er regnestykket
  ovenfor.

## Kredit

Besluttet og bygget 23. nov. 2026. Appen viser kreditten på betalingssiden
(se "Smagsprøve og betaling").

- **Kredit er kroner**, i øre i `credit_entries`, en hovedbog: en tildeling
  (positiv) og forbrug (negativt), der trækker fra én tildeling til en ordre.
  Saldoen er tildelinger, der ikke er udløbet, plus deres forbrug
  (`apps/api/src/credits/credits.ts`).
- **Et indløst gavekort giver kredit** for det, køberen betalte, inklusive de
  ekstra sider. Et udstedt fra admin har intet beløb og giver grundprisen fra
  Stripe plus prisen for de ekstra sider, regnet ud, når kreditten gives.
  Gaver indløst før kreditten fandtes, og som ikke har betalt en bog, får
  kredit, første gang kreditten læses.
- **En gave sendt til en mail ligger på kontoen** med samme mail uden kode,
  når mailen er bekræftet (store og små bogstaver er ligegyldige). Det gælder
  købte og udstedte gaver, når mailen er gået af sted (`sent_at`), men ikke
  annullerede eller udløbne. Gaven regnes som indløst af kontoen, første
  gang kreditten læses (smagsprøven og købet), og køberen får takkemailen som
  ved en indløst kode. Koden i mailen virker stadig som reserve. For kunden
  er gavekortet "en bog"; bag det er det kroner: mindst grundprisen (249 kr.)
  plus de tilvalgte sider.
- **En superadmin kan tildele kredit direkte** på en kundes side i admin
  ("Tildel kredit"): et beløb i hele kroner, uden gavekort og uden mail.
  Tildelingen har ingen gave (`gift_card_id` er null) og gælder som et
  udstedt gavekort med samme grund: 3 år, en test 3 måneder. Den logges som
  `credit_granted` med beløbet i noten. Besluttet 17. dec. 2026.
- **Kreditten gælder som gaven:** 3 år fra købet (en testgave 3 måneder).
  Det, der er tilbage efter et køb, bliver stående til samme dag.
- **Kun til bøger.** Den, der udløber først, bruges først.
- **Ved købet** reserveres kreditten til ordren i en transaktion, der låser
  tildelingerne, så to køb ikke bruger den samme. Dækker den hele prisen, er
  ordren betalt med det samme (beløb 0, ingen Stripe-session). Ellers bliver
  den en rabat ("Din kredit") på Stripe-siden, og sessionen udløber efter en
  halv time. Udløber den, eller fejler en forsinket betaling, giver webhooken
  kreditten tilbage. Et nyt køb af samme bog stopper et ubetalt køb, der holder
  på kredit, først.
- **Gaven peger på bogen,** kreditten betalte (`gift_cards.book_id`, én gave
  pr. bog), og køberen af gaven får `recipient` (se "Adgang til en bog").
- **Webhooken i Stripe** skal sende `checkout.session.expired` og
  `checkout.session.async_payment_failed` ud over de to betalt-hændelser, og
  refusionshændelserne (se "Refusion").

## Samtykke

Besluttet 9. nov. 2026. Skærmene og reglerne for UI'et står i
`docs/STORY_FLOW.md` ("Samtykke").

En livshistorie indeholder næsten altid særlige kategorier af persondata (art.
9): helbred, tro, seksualitet, politisk holdning. Det gælder, uanset om
brugeren taler eller skriver. Grundlaget for at behandle dem er brugerens
udtrykkelige samtykke (art. 9, stk. 2, litra a).

- **Samtykke 1, fortællingen:** vi optager, skriver ned og bruger det,
  brugeren fortæller, også følsomme oplysninger, og ElevenLabs (transskription)
  og Anthropic (skrivning) gør det på vores vegne. Påkrævet, gives på
  `/welcome` én gang pr. konto. Uden det kan bogen ikke skrives.
- **Samtykke 2, stemmen:** vi gemmer en stemmeprøve og laver midlertidige
  kloner af den. Frivilligt, gives før mini-guiden eller i købsboksen på
  smagsprøven. Et nej giver en bog læst op af Ida eller Mads.
- **Hvert samtykke er sit eget flueben,** aldrig sat på forhånd og aldrig en
  del af vilkårene (art. 7(2)). "Ved at fortsætte" er ikke et udtrykkeligt
  samtykke. Vilkårene er en aftale, ikke et samtykke, og accepteres med
  "Fortsæt" på `/welcome` (besluttet 3. dec. 2026).
- **Vi gemmer tidspunkt og tekstversion** for hvert samtykke.
- **Fortælleren giver samtykket,** også når en anden har købt bogen.
- **Tilbagetrækning sletter det, samtykket dækkede:** samtykke 2 sletter
  stemmeprøven straks, samtykke 1 trækkes tilbage ved at slette kontoen.
- **Samtykke 3, analyse:** vi må måle, hvordan brugeren bruger appen (fx
  hvor de stopper op), så vi kan se, hvor folk falder fra. Frivilligt, eget
  flueben på `/welcome` (ikke sat på forhånd), og kan ændres under
  Indstillinger → Privatliv. Gemmes som `profiles.analytics_consent_at` og
  `analytics_consent_version` (`ANALYTICS_CONSENT_VERSION`); et nej sætter
  begge til null. Dækker aldrig det, brugeren fortæller: interviewsvar,
  transskription, bogtekst og stemme måles ikke, uanset svaret. Besluttet 19.
  nov. 2026. Målingen sker med PostHog i EU (`docs/DEPLOYMENT.md`, "PostHog").
- **Det kræver ikke samtykke at tale.** En optagelse, der kun skrives ned, er
  dækket af samtykke 1.
- **ElevenLabs:** deres EU-vilkår (§4(h)) forbyder art. 9-data "except as
  permitted by applicable law". Samtykke 1 er det, der gør det tilladt. Uden
  det må fortællingen ikke sendes til dem.

Ikke afklaret: hvad brugere må fortælle om andre personer, og om stemmen
overhovedet er art. 9 (kloning identificerer ikke nogen). Begge skal en jurist
se på.

## Rå lyd

Rå optagelser af folks livshistorier er det mest følsomme, vi har. Når de er
skrevet ned og stemmeprøven er klippet ud, har de ingen værdi for bogen, så de
slettes.

```
interviewblok (lyd) → transskription + stemmeprøve → rå lyd slettes → kapitel 1
  → teaser med egen stemme → betaling → resten af interviewet → AI skriver
  → teksten låses → hele bogen læses op med en klon af samme stemmeprøve
```

- Hvert lydsvar transskriberes med ElevenLabs Scribe, og transskriptionen
  gemmes uændret. Al AI (story bible, disposition, kapitler, faktatjek og Jev)
  kører på teksten, aldrig på lyden.
- Stemmeprøven klippes ud af interviewets lydsvar, ikke fra en separat
  optagelse. Det kræver samtykke 2 (se "Samtykke"), givet før mini-guiden eller i købsboksen på smagsprøven.
- Prøven laves senest i købsboksen på smagsprøven, før betaling.
  Gavemodtagere ser også smagsprøven, men uden pris: de vælger stemmen og
  åbner bogen. Hvordan, står i `docs/BOOK_PIPELINE.md`.
- **Fallback:** er lyden ikke god nok, siger brugeren først ja senere, eller
  kan de ikke lide klonen, bruges den korte guidede optagelse.
- **Rå lyd slettes fra Storage straks efter transskription**, når brugeren har
  en stemmeprøve. Uden en prøve ligger lyden til 7-dages-oprydningen, også
  efter et nej, så et sent ja kan bruge den. **Senest 7 dage efter upload
  uanset hvad**, så et fejlet job ikke efterlader lyd.
- Transskription og tekst gemmes, så længe bogen findes.

- Anonyme brugere, der ikke opretter konto, slettes med alle data efter 30
  dage (se "Smagsprøve").

Vil vi senere tilbyde "gem de originale optagelser" (fx i abonnementet), er det
et opt-in med eget samtykke, og det gælder kun nye optagelser.

**Bygget:** lydsvar gemmes i den private bucket `audio`, og workeren sletter
hver time alle filer i bucket'en, der er ældre end 7 dage (også filer uden et
svar). Udklip af stemmeprøven og sletning af lyden lige efter brug er bygget: lyden
slettes straks efter transskription, når brugeren har en prøve, og udklipsjobbet
sletter den transskriberede lyd, når prøven er klippet. Under interviewet
klippes prøven først, når der er 2 minutters lyd; på smagsprøven bruges det,
der er tilbage (mindst 30 sekunder). Kloningen sker stadig
kun i lydjobbet (#14).

## Stemmen

Vores ElevenLabs-plan har et begrænset antal stemmepladser, og en stemme hos
en tredjepart er en risiko. Derfor gemmer vi stemmeprøven selv og kloner kun,
når der skal laves lyd.

- **Stemmeprøven** (1-2 minutter) ligger i en privat bucket hos os og hører
  til brugeren, ikke til bogen. Den er det eneste sted, stemmen findes mellem
  to lydjob.
- **En klon lever kun i ét lydjob:** klon fra prøven, lav lyden, slet klonen.
  Teaser (som også er testen af klonen), hele bogen og genindspilning af et
  kapitel er hvert sit job. Hele bogen er ét job, så den læses op med én klon.
- **Antal pladser begrænser kun, hvor mange job der kører på én gang,** ikke
  hvor mange brugere der har en stemme. Er alle pladser optaget, venter
  jobbet i køen.
- **Stemmeprøven slettes,** når bogen er læst op og genindspilningerne er
  brugt eller udløbet, efter 30 dage uden køb i smagsprøven, når samtykke 2
  trækkes tilbage, eller når kontoen slettes. Vælger brugeren at gemme sin
  stemme, er det et opt-in med eget samtykke, og så beholder vi prøven.
- **ElevenLabs-planen** skal mindst være Starter: gratisplanen har hverken
  stemmekloning eller kommerciel licens. Træning på vores data skal være slået
  fra på kontoen.

## Bibliotek og abonnement

- Bibliotekstælling = aktive rækker i `book_access` (role creator for egne
  bøger + recipient). Bøger givet væk tæller ikke hos giveren.
- 0-2 bøger: gratis. 3+ bøger: 29 kr./md. eller 228 kr./år.
- Ophører abonnementet, får bøger over 2 `archived_at` og låses. De slettes
  aldrig og gendannes ved genoptagelse.
- Gaveaktivering går altid igennem. Over grænsen får brugeren en frist (fx 30
  dage).

## Adgang til en bog

Bygget 19. nov. 2026 (#81). Rollen står i `book_access.role` og kommer med på
bogen i api'en (`Book.role`).

- **creator:** den, der fortæller og laver bogen. Kun skaberen kan ændre bogen,
  starte AI-kald og se råmaterialet (svar, fakta, disposition, stemme).
  `BooksService.getAsCreator()` giver 403 til alle andre.
- **recipient:** køberen af gaven og familien. Kan kun læse og lytte (bogen,
  kapitlerne og lyden). Ser først bogen, når den er færdig (trinnet `ready`);
  før det findes den ikke for dem (404), heller ikke i biblioteket.
- **Den, bogen er givet videre til** ("Giv bogen videre" nedenfor), er stadig
  `recipient`, men `Book.keeper` er sand: må dele bogen, fjerne adgang, give den
  videre og slette den, men ikke ændre den. `role` får ingen ny værdi, for ældre
  mobilapps afviser så hele biblioteket. `ownsBook()` og `getAsOwner()` dækker
  skaberen og den nye ejer.
- Køberen af et gavekort får `recipient` automatisk, når modtageren laver sin
  bog med gaven. Modtageren kan fjerne adgangen igen.
- Skaberen inviterer familien fra `/family` (`book_invites`): en **mail** sendes
  via Brevo og kan bruges én gang; et **delelink** sender skaberen selv videre,
  og det virker for alle, til skaberen lukker det. Begge fører til
  `/invite/{token}`, hvor man logger ind. Invitationen åbner så i en modal på
  biblioteket, hvor man siger ja og får `recipient`, eller ser, at bogen
  allerede er delt med en. `/family` viser bøgerne og åbner modalen "Del bog",
  som også åbnes fra bogmenuen og `/books/:id/read`. Al redigering sker i
  modalen: invitér, fjern en med adgang eller en ventende invitation, og lav
  eller luk linket. Mailen findes i to udgaver: har
  adressen en konto, står der "log ind og se bogen", ellers "opret en gratis
  konto". Skaberen ser ikke, hvilken der blev sendt. At lukke et link
  fjerner ikke adgang, der allerede er givet; det gør "Fjern" på personen.

- En bog, en anden har delt, har et ikon på kortet i biblioteket, der folder
  "Delt med dig" ud, når musen er over det. "Delt af {navn}" (`Book.sharedBy`,
  ejerens navn) står i listevisningen og i ⋯-menuen på mobil.

## Sletning af en bog

- Kun ejeren kan slette en bog, fra ⋯-menuen på bogkortet og efter en
  bekræftelse.
- Sletningen er en soft delete: `books.deleted_at` sættes, og bogen skjules
  straks for alle med adgang. Den tæller ikke med i biblioteket.
- Workeren sletter bogen helt efter `DELETED_BOOK_PURGE_DAYS` (30). Svar,
  transskriptioner, opsætning, jobs og `ai_usage` følger med via cascade. Rå
  lyd er allerede væk efter 7 dage.
- **Betalte køb slettes aldrig** (besluttet 22. dec. 2026). `orders.book_id` og
  `orders.user_id` sættes til null, og refusionerne følger købet.
  `orders.template` gemmer bogtypen; titlen gemmes ikke. Kunden og admin ser
  "Slettet bog". Alle betalte køb står i admin under Brugere, Ordrer, også
  når kontoen er væk ("Slettet bruger"). Et køb, der aldrig blev betalt, slettes med bogen, og kredit
  reserveret til det gives tilbage.
- Stemmen hører til brugeren og ikke til bogen, så den slettes ikke med.
- **En konto slettes først helt, når dens bøger er væk.** `books.creator_id` er
  `restrict`, så en sletning direkte i Supabase-dashboardet fejler, så længe
  brugeren er skaber af en bog, også en slettet, der ikke er purget endnu.
  Brugeren sletter selv kontoen i appen ("Sletning af konto" nedenfor), og
  familien får en mail, før bøgerne er væk for altid.
- Ikke afklaret endnu: hvad en modtager af en gave kan (fjerne bogen fra sit
  eget bibliotek?), og om en betalt bog eller en bog givet væk kan slettes.

## Sletning af konto

Bygget 22. dec. 2026 i api, worker, mobilapp og web
(`docs/superpowers/plans/2026-12-22-slet-konto.md`). Landingen har en offentlig
side om det, som Google Play kræver: `/slet-konto` og `/delete-account`.
"Skriv til os" dér og på privatliv og vilkår fører til `/kontakt` og
`/contact`, som kun linkes derfra og ikke må i menu eller søgemaskiner.

- Brugeren lukker selv kontoen (`POST /me/close`). `profiles.closed_at` sættes,
  og alle enheder logges ud. Vores egne konti (staff) kan ikke lukkes her.
- Brugerens egne bøger får `deleted_at` med **præcis samme tidspunkt** og følger
  reglerne for slettede bøger. Bøger, andre har delt, røres ikke.
- Kontoen kan åbnes igen i `ACCOUNT_REOPEN_DAYS` (30, samme frist som en slettet
  bog) med `POST /me/reopen`. Login alene åbner den ikke. Kun bøger med kontoens
  tidspunkt kommer tilbage, så en bog, brugeren selv slettede før, forbliver
  slettet. Efter fristen svarer api'en 410.
- `AuthGuard` svarer 403 `account_closed` på alt andet end `GET /me` og
  genåbning. En rute åbnes for lukkede konti med `@AllowClosedAccount()`.
- **Mails:** brugeren får én, når kontoen lukkes, og en påmindelse
  `ACCOUNT_REMINDER_DAYS` (7) før sletningen (`profiles.close_reminder_at`).
  Familien får én mail, kun om færdige bøger, for andre har de aldrig set.
- **Log ind med Apple** trækkes tilbage, når kontoen lukkes i iPhone-appen: Apples
  ark vises, og api'en bruger koden derfra. Annullerer brugeren arket, lukkes
  kontoen ikke. Siger Apple nej, lukkes kontoen alligevel, og fejlen logges. Fra
  web og Android trækkes det ikke tilbage. Efter en genåbning virker Apple-login igen.
- **Apples skjulte adresse** ("Hide My Email", `@privaterelay.appleid.com`) vises
  aldrig i menuen eller indstillinger (`visibleEmail`). Der står "Skjult af
  Apple", og kunden kan skrive sin egen mail, som bekræftes med en kode og
  erstatter den. Indtil da går alle mails gennem Apple.
- **Den endelige sletning** kører i workerens daglige oprydning, efter bøgerne.
  Personen og hændelserne slettes først i PostHog. Så slettes kontoen i Supabase
  Auth, resten følger med via cascade, og filerne tages af oprydningen af filer
  uden række. Fejler én konto, også hos PostHog, prøves den igen næste dag. Samme mail kan derefter oprette en ny, tom konto.
- **Et indløst gavekort er brugt, også når kontoen er slettet.**
  `gift_cards.redeemed_by` bliver null, så det er `redeemed_at`, der afgør det.

## Giv bogen videre

Bygget 26. dec. 2026 og **slået til** 27. dec. 2026 (`HANDOVER_ENABLED` i
`packages/shared`) uden juristgennemgang, efter udviklerens beslutning (`docs/superpowers/specs/2026-12-26-giv-bogen-videre-design.md`).

- Kan familien læse en færdig bog, vælger fortælleren pr. bog, når kontoen
  slettes: giv den videre til en bestemt person, eller slet den også. Kun et valg
  fra "Del bog" er sat på forhånd, og at give videre kræver altid sit eget flueben
  (`HANDOVER_CONSENT_VERSION`).
- **Hvem der skal passe på bogen efter ejeren** (bygget 27. dec. 2026) vælges i
  "Del bog" blandt dem, der har adgang: højst én pr. bog (`book_heirs`), med et
  flueben for sig (`HEIR_CONSENT_VERSION`). Den valgte får ingen besked og ingen
  ekstra rettigheder. Valget kan altid skiftes og forsvinder med adgangen.
  Mobilappen har ikke "Del bog", men bruger valget, når kontoen slettes.
- Valget ligger i `book_handovers`, og intet flyttes i de 30 dage. Bogen skjules
  ikke, så familien læser videre. En genåbnet konto fjerner valget.
- Modtageren får en mail og et kort på forsiden og skal selv sige ja. Svaret kan
  ikke laves om. 7 dage før fristen spørges der igen, og resten af familien får
  besked, hvis ingen har sagt ja.
- Når fristen er gået, afgør workeren det (`settleHandovers`), før bøgerne
  slettes. Har modtageren sagt ja og stadig adgang og en åben konto, skifter
  `books.creator_id`, og `books.handed_over_at` sættes. Ellers slettes bogen med
  kontoen.
- Kun bogen, dens lyd og familiens adgang følger med. Svar, fakta, disposition og
  opslag om bogen slettes (`HANDOVER_DELETES`). En ny tabel med `book_id` skal
  sættes i den liste eller i `HANDOVER_KEEPS`; en test fejler ellers.
- Trinnet for en overdraget bog er altid `ready`, for det, trinnet ellers regnes
  ud af, er slettet.
- **Ved et dødsfald** (bygget 27. dec. 2026) skriver familien til os. En superadmin
  trykker "Dødsfald" på brugeren i admin og skriver, hvilken dokumentation vi har
  set. Kontoen lukkes som ellers, og den valgte har 30 dage til at sige ja. Hver
  færdig bog skal have en valgt person, ellers kan kontoen ikke lukkes herfra.
  Den lukkede konto får stadig en mail og kan åbnes igen, hvis det er en fejl.
  Mailene har egne tekster (`account.*.death.*`).
- **Fortælleren kan få en overdraget bog slettet** (bygget 27. dec. 2026) ved at
  skrive til os, som samtykket lover. En superadmin trykker "Slet for fortælleren"
  på bogen hos den nye ejer og skriver, hvordan vi ved, at det er fortælleren, for
  kontoen er væk. Bogen forsvinder straks for alle og slettes helt efter 30 dage.
  Den nye ejer får en mail (`account.narrator.*`). Knappen følger ikke
  `HANDOVER_ENABLED`: en bog, der er givet videre, skal altid kunne slettes.
- Ikke bygget: ny oplæsning med en afdøds stemme (#130).

## Gavekort

Bygget 11. nov. 2026 (#21), kun digitalt. Udseende og flow efter designet
"Storvify - Kundedashboard" (#67-#72).

- **Køb kræver login** og sker i fire trin på `/gifts/new`: modtagerens navn,
  hilsen (højst 80 tegn, valgfri) og fra-navn, levering og betaling. Køberen
  betaler med Stripe Checkout til samme pris som en bog og lander på
  kvitteringen `/gifts/{id}?paid=1`. Webhooken sætter `gift_cards.paid_at`;
  kun den markerer et gavebevis betalt. Stripe sender kvitteringen.
- **To gaver** (bygget 26. dec. 2026): køberen vælger i trin 1 mellem "En kort
  bog" (10 sider, 249 kr.) og "Hele livet" (20 sider, 298 kr.). Valget er
  ekstra sider i `gift_cards.extra_pages` (`GIFT_BOOKS`, 0 eller 10), og prisen
  følger "Sider og pris" med en linje mere i Stripe Checkout. Mailen og det
  printede gavekort siger, hvilke bøger gaven dækker (`giftCoversLife`). Gaven
  er stadig kredit (se "Kredit"), så modtageren kan vælge en anden bog og selv
  betale resten. Gamle bundles kan stadig sende 5 og 15 (`GIFT_EXTRA_PAGES`),
  og kun de gaver, og udstedte med andre sidetal, nævner antallet i mailen.
- **Levering** (`gift_cards.delivery`): `email` eller `print`.
  - `email`: workeren mailer gavekortet (HTML og tekst) til modtageren, når
    datoen (højst et år frem) og klokkeslættet (`deliver_time`, standard
    8.00) er nået i dansk tid, på køberens sprog. Job hvert 5. minut, så
    mailen går senest 5 minutter efter. Skal den sendes nu, lægger api'en
    jobbet i køen med det samme (`SEND_DUE_GIFTS`), når gaven er betalt,
    udstedt, gensendt eller flyttet, så den ikke venter på næste runde. En gave, der er indløst før datoen,
    sendes ikke. Har køberen bedt om det (`copy_to_buyer`), får køberen en
    kopi på sin login-mail.
  - Mailen viser koden, sidste dag den kan indløses og hvilke bøger gaven
    dækker. Skabelonen ligger i `@storvify/shared` (`giftMail`), så admin kan
    vise den ("Se mailen"), før et gavekort udstedes; workeren sender den.
    Logoet er tekst, og skrifterne hentes ikke udefra (ingen Google Fonts),
    så mailklienten viser Arial.
  - Køberen kan flytte dato og klokkeslæt under Ordrer og gaver, så længe gaven er
    planlagt (hverken sendt eller indløst); ellers svarer api'en 409. Samme
    grænser som ved køb. Er tidspunktet passeret, sendes den ved næste runde.
  - Køberen kan skifte afsender ("Fra", og hilsenen, hvis den er sat) på en
    mail-gave, indtil den er sendt, og på en print-gave, indtil den er
    indløst (`PATCH /gifts/{id}/greeting`); ellers 409. En allerede printet
    gave ændrer sig ikke, så appen beder køberen printe igen.
  - `print`: sendes aldrig og har ingen modtagermail. Køberen giver den selv.
  - Alle gaver har et A5-gavebevis med for- og bagside. "Download PDF" på
    gavens side åbner browserens printvindue, hvor det gemmes som PDF.
- **Status** i appen: `scheduled` (Planlagt), `sent` (Aktiv; en print-gave er
  aktiv, så snart den er betalt), `redeemed` (Indløst) og `expired` (Udløbet).
- **Gyldighed:** 3 år fra købsdagen (dansk dato), regnet ud fra `paid_at`.
  Et testgavekort (grunden `test`) gælder kun i 3 måneder.
  En udløbet gave kan ikke indløses (410).
- **Kode:** 12 tegn uden 0/O og 1/I (60 bit), engangs. Vises som
  `XXXX-XXXX-XXXX`; små bogstaver, mellemrum og bindestreger ignoreres.
- **Indløsning** på `my.storvify.com/gift/{code}` (QR-koden og mailen peger
  hertil; `storvify.dk/g/{code}` viderestiller). Koden kan også skrives på
  `/gifts/redeem` uden et eksempel på kortet, på Gaver-siden og, uden køb, i
  en modal fra "Indløs det her" under Ordrer og gaver (bygget 10. dec. 2026).
  Feltet sætter selv en bindestreg efter hvert fjerde tegn.
  Opret konto og login har øverst et lille kort, "Har du fået et
  gavekort?", der åbner samme modal: koden slås op uden login, og en gyldig
  gave huskes, og kortet bliver til gaven på samme plads, som når man kommer
  fra mailen. Efter konto eller login sendes man til gaven, som indløses med
  det samme.
- **Indløs på landingen** (bygget 10. dec. 2026): "Indløs gavekort" står på
  gavesiden og i mobilmenuen (ikke i footeren, hvor linkene ellers brækker
  i to rækker) og åbner en modal (`#indlos`,
  `#redeem` på engelsk) på alle landingens sider; den fylder hele skærmen på
  mobil. `storvify.com/indlos` og `/redeem` (adressen i gavemailen) åbner
  forsiden med modalen. Koden slås op uden login i api'en
  (`GET /gifts/public/{code}`, samme rate-limit pr. IP), og modalen skifter
  til gavekortet med til, fra, hilsen og sidste dag. "Indløs gaven" går til
  `my.storvify.com/gift/{code}?redeem=1`; uden login sendes man direkte til
  opret konto (med gaven øverst og "Log ind" for dem med en konto) og kommer
  tilbage til gaven bagefter. Med login vises gavens side med kontoen og
  "Skift konto" som ellers. Intet udfyldes med modtagerens mail, og koden
  kommer aldrig i landingens adresse.
  Siden viser gaven uden login (navne og hilsen); indløsningen kræver login,
  og en ny bruger kommer tilbage til gaven efter konto og profil. Efter
  indløsningen sendes modtageren direkte til `/books/create`; åbnes linket
  igen, vises "Nu begynder din historie" med kortet som indløst. Højst 10
  forkerte koder i timen pr. bruger, og pr. IP uden login.
- **Hvilken konto** (bygget 23. nov. 2026): koden er ikke bundet til en
  mail, så den, der er logget ind, indløser den. Siden viser derfor kontoens
  mail ved knappen og "Skift konto", der logger ud i browseren og bliver på
  gaven, så man kan logge ind på den rigtige konto. Er gaven mailet til en
  anden adresse end kontoens (`sentToOtherEmail`, sammenlignet i api'en uden
  forskel på store og små bogstaver), advarer siden, og "Skift konto" bliver
  den primære knap. Indløsningen er ikke spærret, for modtageren kan have
  flere mails. Modtagerens mail sendes ikke til appen. En print-gave har
  ingen modtagermail og giver ingen advarsel.
- **Åbnet:** `gift_cards.opened_at` sættes første gang siden for koden
  (`/gift/{code}`) åbnes, af en uden login eller en anden end køberen. Målt
  i api'en, ingen sporingspixel i mailen. Køberen ser det i forløbet under
  Ordrer og gaver.
- **Tak:** første gang en gave indløses, mailer workeren køberen, at gaven er
  indløst.
- **Modtagne gavekort** (bygget 10. dec. 2026): Gaver-siden viser de
  gavekort, brugeren har indløst (også dem, der lå på kontoens mail), med
  hvem de er fra, kreditten, der er tilbage, og sidste dag. Et tryk åbner
  gavens side med hilsenen. Sektionen vises kun, når der er nogen. De står
  ikke under Ordrer og gaver, som kun er brugerens egne køb.
- **Modtageren laver sin egen bog** og er dens skaber. Gaven er kredit, som
  betaler bogen helt eller delvis ved købet (se "Kredit").
- **Udstedt fra admin** (bygget 19. nov. 2026, #86): vi kan give et gavekort
  væk uden betaling (kompensation, konkurrence, presse eller test, med en
  frivillig note). Det har ingen Stripe-session og intet beløb, men en grund
  (`gift_cards.issue_reason`) og hvem af os der udstedte det (`issued_by`).
  `paid_at` er udstedelsen, så kode, gyldighed, mail og indløsning er som et
  købt. Det sendes med det samme (Nu) eller på en dato og et klokkeslæt i
  dansk tid (Planlæg), med samme grænser som ved køb. Det tæller ikke som omsætning eller
  betalende kunde og står ikke i nogens Ordrer og gaver. Begge staff-roller
  (`admin` og `developer`) må udstede; der er intet loft, men hver handling
  står i loggen (`admin_actions`). Mailen siger "fordi Storvify har givet dig
  en gave" i stedet for "via Storvify".
- **Testbrugere** (bygget 23. nov. 2026): et gavekort udstedt med grunden
  `test` er fra Storvify uden hilsen og sender en testmail i stedet for
  gavekortet. Testmailen er testens vejledning: de seks opgaver, koden og
  linket til Google-formularen, hvor optagelsen uploades. Modtagerens mail
  sættes i Access-politikken "Testpersoner", så de kommer gennem Access, mens
  appen er låst (docs/DEPLOYMENT.md), og tages ud, når gavekortet annulleres. Hele guiden ligger som PDF
  på api'en (`TEST_GUIDE_PDF`) og har kun det, mailen ikke har (optagelse,
  tænk højt, hvis du sidder fast). Den står både som link og som
  vedhæftet fil, som workeren henter fra api'en ved afsendelsen. Knappen går til gavekortet
  (`/gift/{code}`) som i den rigtige gavemail, så testen starter som en
  gavemodtagers. Svar på mailen lander i Henvendelser. En testbruger er den, gavekortet
  blev udstedt til fra brugerens side, eller den, der indløste det. Ingen
  kolonne: reglen står ét sted (`apps/api/src/customers/testers.ts`).
  Testbrugere har et mærke og et filter i Brugere og tæller ikke på
  overblikket (signups) eller under Analytics (bøger, funnel, bogtyper,
  gavekort og køb pr. uge). Deres data slettes ikke automatisk efter testen;
  vil en testbruger ud, er det en almindelig sletning af kontoen.
- **Gensend fra admin:** sender med det samme: sætter `sent_at` til null og tidspunktet til nu,
  evt. med en rettet modtagermail; en print-gave bliver til en mail-gave.
- **Annulleret** (`cancelled_at`), kun fra admin og kun før indløsning: sendes
  ikke, kan ikke indløses (410), og køberen kan ikke ændre den mere (409).
  Status `cancelled` (Annulleret) i appen og admin. Kan ikke fortrydes.
- **Refusion:** et købt gavekort, der ikke er indløst, kan refunderes. Ved en fuld refusion annulleres det (se "Refusion").
- **Ikke bygget:** PDF på mail og NFC-kort.

## Ordrer og gaver

Bygget 12. nov. 2026 (#75-#79) efter designet "Ordrer og gaver - historik".
`/orders` viser brugerens betalte køb, bøger (`orders`) og gavekort
(`gift_cards`), nyeste først, med faner for Alle, Gavekort og Bøger. Et
ubetalt køb (afbrudt Stripe) vises ikke. Fra lg (1024 px) og op står den
valgte ordre i et panel ved siden af listen; ellers er `/orders/{id}` sin egen
side. En række åbner ordren, ikke gavens side.
Listen over givne gavekort står her, ikke på Gaver-siden. Kvitteringen lige
efter købet (`/gifts/{id}?paid=1`) er uændret.

- **Ordrenummer:** fælles sekvens (`order_number_seq`, fra 1001) for begge
  tabeller, så et nummer aldrig findes to gange. Vises som `SV-1001`.
- **Betalingsmetode og kvittering:** webhooken henter betalingen hos Stripe
  og gemmer metodens type (`payment_method`, fx `card` eller `mobilepay`) og
  Stripes kvitterings-link (`receipt_url`). Fejler opslaget, er købet stadig
  betalt; så mangler de bare. Køb fra før #75 har ingen af dem.
- **Forløb for et gavekort:** købt og betalt, kvittering sendt, planlagt
  eller sendt (en print-gave er klar til print), åbnet af modtageren, og
  indløst (eller udløbet). Første trin, der ikke er nået, er "Nu".
- **Handlinger:** skift tidspunkt og afsender (kun her, ikke på gavens side), download
  gavekortet som PDF (printvinduet, som på gavens side), download
  kvitteringen, og for en bog: åbn bogen. En slettet bog kan ikke åbnes, men
  købet står der stadig.

## Refusion

Besluttet og bygget 5. dec. 2026 (#86). Kun fra admin; kunden kan ikke selv
anmode i appen.

- **To personer.** Alle fra staff kan anmode om en refusion af et køb (en bog
  eller et købt gavekort) med beløb, grund og en note. Kun en `superadmin`
  kan godkende eller afvise, og afvisningen kræver en note. En superadmins
  egen anmodning godkendes med det samme. Hvert trin står i loggen
  (`admin_actions`). Rollerne: Marc er `superadmin`, Tobias og Mikkel er
  `admin` (se docs/ARCHITECTURE.md om roller).
- **Hvad der kan refunderes:** kun køb med en betaling i Stripe, fra web
  (Checkout-session) eller mobilappen (PaymentIntent). Et køb
  betalt helt med kredit og et udstedt gavekort har ingen betaling at
  refundere. Et indløst gavekort kan ikke refunderes; modtageren beholder
  sin kredit og sin bog.
- **Beløbet** er hele det, der er tilbage, som standard, men kan være lavere
  (delvis). Et køb kan refunderes i flere dele, men kun én refusion ad
  gangen må være åben (`requested` eller `pending`), og tilsammen højst det,
  kunden betalte.
- **Stripe og webhooken.** Først ved godkendelsen kalder api'en
  `refunds.create` med refusionens id som idempotency key, så et nyt forsøg
  aldrig sender pengene to gange. Status er `pending`, til webhooken
  (`refund.created`, `refund.updated`, `refund.failed` eller
  `charge.refunded`) siger `succeeded` eller `failed`. Webhooken er sandheden
  og idempotent: følgerne sker kun, når status skifter til `succeeded`, og en
  gennemført refusion forlades aldrig. Fejler kaldet til Stripe, står
  refusionen som `failed` med Stripes forklaring og kan anmodes igen.
- **En fuld refusion af en bog** låser bogen igen (`books.paid_at` sættes til
  null, så bogen står bag betalingsmuren efter kapitel 1, og skrivning og
  oplæsning stopper). Det skrevne bliver liggende, så kunden kan købe igen.
  Kredit, der betalte en del af købet, gives tilbage. En delvis refusion
  ændrer ikke bogen.
- **En fuld refusion af et gavekort** annullerer det allerede ved
  godkendelsen, så det ikke kan nå at blive indløst, mens Stripe sender
  pengene. Fejler refusionen, gælder gavekortet igen, medmindre en af os har
  annulleret det for sig.
- **Refunderet i Stripe-dashboardet:** webhooken finder købet via betalingen
  og gemmer refusionen (uden anmoder), og følgerne sker som ved en godkendt.
- **Kunden** ser det refunderede beløb under Ordrer og gaver. Stripe sender
  kvitteringen for refusionen.
- **Købt i mobilappen:** en gennemført refusion meldes også til Apple eller
  Google (se "Melding til butikkerne").
- **Omkostningerne** (#107) trækker en delvis refusion fra omsætningen uden
  moms; Stripe beholder gebyret. For et køb i mobilappen trækkes også
  butikkens 10 % fra (`STORE_FEE`), regnet af beløbet inkl. moms efter
  refusioner, til Apple har svaret på, om det er med eller uden moms. En helt refunderet bog er ikke betalt mere,
  så dens AI-forbrug tæller som spild.

## Delte bøger

Privat (standard), kun med link, eller offentlig. Skal vises på
`storvify.com/b/{slug}`. Ikke bygget endnu: api'en har intet endpoint til det,
og ruten i `apps/web` er fjernet, indtil featuren bygges (M10, #108).

## Sager

En henvendelse fra "Skriv til os" eller en mail til support@ er en sag
(`support_threads`). Kunden ser sine sager under Hjælp (`/help/cases/:nummer`),
når tråden hører til kundens konto; tråde om en feedback vises kun i admin.

Kontaktformularen på landingen (`/kontakt` og `/contact`, uden login) giver også
en sag. Mailen er ikke bekræftet, så sagen kobles aldrig til en konto, kunden
får ingen bekræftelse på mail, og den vises kun i admin. Højst
`PUBLIC_CONTACT_LIMIT_PER_HOUR` pr. IP i timen.

- **Status for kunden:** Lukket, hvis vi har lukket sagen. Ellers "Venter på
  os", når seneste besked er kundens, og "Besvaret", når den er vores. En mail,
  Brevo ikke fik sendt, vises ikke for kunden.
- **Status i admin:** Lukket vinder over Ny (ulæst), der vinder over
  Besvaret, der vinder over Læst. Besvaret sættes kun af et sendt svar og
  nulstilles sammen med læst, når kunden skriver igen; den kan ikke sættes i
  hånden. Læst sættes, når sagen åbnes, og kan sættes tilbage med "Markér som
  ulæst".
- **En ny besked åbner sagen igen**, uanset om den kommer fra kunden i appen,
  fra kunden på mail eller fra os.
- **Mails:** en ny sag giver en bekræftelse med link til sagen. Vores svar har
  hele teksten og, når kunden kan se sagen i appen, et link, der beder dem svare
  der. Svar på mailen lander stadig i tråden.
- **Vedhæftninger:** fra kunden i appen (billeder og PDF) og fra os i admin
  (kun JPG og PNG, som Brevo kan vedhæfte en mail). Højst 3 pr. besked og 10 MB
  pr. fil. Vores billeder sendes med mailen og vises i kundens sag i appen.
  Det første svar på en feedback kan ikke have billeder, fordi tråden først
  oprettes med svaret.
- **Feedback fra en besked:** ud for hver besked i en sag i admin står en
  knap med handlinger (opret feedback, kopiér tekst). En kundes besked kan
  blive til én feedback. Teksten er udfyldt med beskeden og rettes, så kun det
  brugbare kommer med, og der vælges mindst ét emne. Feedbacken hører til
  sagens bruger, eller ingen, hvis mailen kom fra en ukendt afsender. Den må
  ikke kontaktes som feedback (vi svarer i sagen), tæller som læst og linker
  tilbage til sagen. Beskeden får mærket "Feedback oprettet".
- **Arkiveret feedback:** en af os kan arkivere en feedback med ikonet i
  hjørnet. Den står så kun under Arkiveret og tæller ikke med i tallene,
  emnerne eller ulæste. Den kan hentes frem igen. Begge dele står i loggen.
- **Sagen på brugeren:** en sag hører til en bruger, når kunden var logget ind
  i "Skriv til os", eller når afsenderen af en mail har samme adresse som en
  bruger. Mails fra en ukendt adresse hører ikke til nogen. Brugere i admin
  viser antal sager pr. bruger med et mærke for ulæste og åbne, filteret "Har
  skrevet til os", og brugerens sager under Henvendelser. Sagen linker til
  brugeren ("Se brugeren"). Henvendelser har ét filter, enten en status eller
  et emne.

## Datamodel

Bygget (#10): `profiles`, `books`, `book_access`, `generation_jobs`, `ai_usage`
og `can_hold_more_books()`. Også `interview_sessions` og `interview_messages`
(kun id, emne, tekst og lyd indtil videre). Skemaet i `packages/db` er sandheden. Resten
oprettes med den feature, der bruger dem.

| Tabel | Felter |
| --- | --- |
| `profiles` | alle brugere, gratis. `locale` styrer UI, mails og fakturaer |
| `books` | creator_id, template, template_version, recipient_info (jsonb), status, language, prompt_version |
| `interview_sessions` | book_id, phase, completeness (0-100), coverage (jsonb) |
| `interview_messages` | session_id, topic_key, content (tekst eller rå transskription), audio_path, audio_duration_ms, audio_deleted_at. role kommer med AI-spørgsmålene |
| `story_bibles` | book_id, facts (jsonb), version, approved_at |
| `book_outlines` | book_id, title, chapters (jsonb), approved_at |
| `book_chapters` | book_id, index, content (jsonb), status, version, locked_at |
| `voices` | user_id, consent_at, consent_version, sample_path, deleted_at. Klonens id hos ElevenLabs lever kun i lydjobbet |
| `audio_tracks` | chapter_id, url, timestamps (jsonb), voice_id |
| `generation_jobs` | book_id, step, status, attempts, error |
| `ai_usage` | job_id, step, model, input_tokens, output_tokens, cost, confidence |
| `book_assets` | fotos, omslag, PDF i Storage |
| `orders` | stripe_session_id (web) eller stripe_payment_intent_id (mobilappen), begge null, når kreditten betalte det hele, store, store_token, number, beløb, payment_method, receipt_url |
| `store_reports` | store (apple / google), kind (purchase / refund / unused), status (pending / sent / manual), order_id, refund_id, purchase_id, token, amount, currency, occurred_at, send_after, sent_at, error |
| `credit_entries` | user_id, amount (øre, + tildeling / - forbrug), currency, expires_on, gift_card_id, grant_id, order_id |
| `gift_cards` | code, purchaser_id, stripe_session_id, paid_at, modtagerens navn og mail, number, payment_method, receipt_url, from_name, message, deliver_on, deliver_time, sent_at, opened_at, redeemed_by, redeemed_at, book_id |
| `book_access` | book_id, user_id, role (creator / recipient), archived_at |
| `subscriptions` | user_id, stripe_id, plan (monthly / yearly), status, period_end |

## Faser

- **MVP:** bruger, guidet interview, bogproduktion (tekst + egen stemme), køb
  af bog, digitalt gavebevis, aktivering.
- **Fase 2:** abonnement, arkivering, PDF/print, admin.
- **Fase 3:** NFC-gavekort, React Native-app, flere bidragydere til samme bog.
