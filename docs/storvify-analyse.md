# Er Storvify pengene værd?

Analyse fra 26. december 2026, lavet på arbejdskopien af `develop` (inkl. ændringer, der ikke er committet).

**Sådan er den lavet**

- **Set:** koden, landingen og appen kørt lokalt, samt samlede tal pr. bog fra databasen (kun læst).
- **Antaget:** står der "antagelse", er det vores vurdering, ikke noget vi har målt.
- **Ikke gjort:** ingen betaling, AI-skrivning eller oplæsning er startet. Lyden er ikke lyttet igennem, så lydscoren bygger på koden. Interview, oprettelse af konto og mobilappen er vurderet ud fra koden.
- **Ingen kundedata:** databasen har 10 brugere med bøger og 7 betalte ordrer. Alle 7 ordrer er test (bekræftet af Marc). Analysen kan derfor ikke sige noget om konvertering.

**Konceptet**

Storvify laver en personlig bog om et menneskes liv. Fortælleren, ofte 60+, bliver interviewet med stemmen, AI skriver bogen i fortællerens egne ord, og den kan læses op med fortællerens klonede stemme. Køberen er ofte et voksent barn, der giver den som gave. Kerneløftet er: "Fortalt én gang. Hørt hele livet."

**Her siger koden noget andet end opgaven**

- Storvify laver ikke AI-historier generelt, og lyden er ikke det første, kunden får. Lydbogen laves til sidst, efter interview, køb, skrivning og godkendelse.
- Der er intet at opsige. Bogen er et engangskøb, og abonnementet findes kun som tekst på prissiden. "Opsige" læses derfor som: går i stå, beder om pengene tilbage eller anbefaler os ikke.

## Beslutninger efter analysen (26. dec. 2026)

- Åbning for betalende kunder inden for 2-4 uger. Derfor rettes de forkerte løfter først.
- Et afvist afsnit stopper ikke bogen. Kunden godkender et forslag, retter det eller springer det over i lyden.
- Lydeksemplet laves med en fra teamets familie.
- PDF først, tryk senere.
- To gavebeviser: 249 kr. til "Det, jeg vil give videre" eller en periode af livet, og et til hele livshistorien.
- Abonnementet bliver på prissiden, fordi det skal sættes i gang snart. Det går forud for anbefalingerne nedenfor om at fjerne det.
- Alle 7 betalte ordrer er test. Ingen rigtig kunde venter på en bog.

Spec: `docs/superpowers/specs/2026-12-26-klar-til-aabning-design.md`. Byggeplan:
`docs/superpowers/plans/2026-12-26-klar-til-aabning.md`. Den afløser afsnit 8.

## 1. Konklusion

**Delvist.** Idéen og skrivemotoren er 249 kr. værd. Det, kunden får leveret, er det ikke sikkert endnu.

- **Det gode:** Bogen bygger kun på det, der er fortalt, hver påstand tjekkes, og kunden retter og godkender alt. At høre sin mor læse sin egen historie er svært at få andre steder (antagelse).
- **Det, der mangler:** En betalt bog kan gå i stå i oplæsningen. "Download bogen" loves ved købet, men findes ikke. Siden "Hør et eksempel" har ingen lyd.
- **Økonomien holder.** To færdige bøger med lyd kostede 4,22 og 7,67 USD i AI, ca. 29 og 52 kr. Af 249 kr. er der ca. 194 kr. tilbage efter moms og Stripe. Problemet er værdi og levering, ikke pris.

## 2. De 3 største grunde til ikke at betale eller anbefale

### 1. Man kan betale og ikke få sin lydbog

En betalt testbog har stået på "Vi læser op med din stemme, 1 af 6 kapitler" siden 21. december. ElevenLabs afviste teksten med fejl 403, `content_against_policy`.

- Fejlen behandles som en midlertidig fejl og prøves igen op til fem gange, selv om teksten er den samme (`apps/worker/src/audio/elevenlabs.ts:57`).
- Ét afvist afsnit stopper alle de følgende kapitler (`apps/worker/src/audio/book-voicing.ts:71`).
- Teksten er låst, og admin har ingen knap til at prøve igen. Kunden ser i bedste fald "Det tager længere end ventet".

Bogen hænger lige nu, fordi den lokale worker er slukket før femte forsøg. I drift ville den ende som fejlet med en mail til support, men kunden ville stadig mangle sin lydbog. Livshistorier handler om krig, sygdom og død, så det kan ske igen (antagelse). Vi har ikke undersøgt, hvilket afsnit der blev afvist. En anden betalt bog har stået i kø siden 25. november uden fejl. Årsagen er ukendt.

### 2. Man kan ikke høre, hvad man køber

- "Hør et eksempel" viser "[Lydeksemplet er ikke lagt op endnu]" og en død afspiller (`apps/web/components/listen-page.tsx:15`).
- Den første egen smagsprøve kommer først efter ca. 40 minutters tale for en kort bog og ca. 70 for en livshistorie (`packages/shared/src/memories.ts:122`), plus faktatjek og ventetid.
- Smagsprøven er højst 480 tegn, 34 sekunder i den bog vi åbnede (`packages/shared/src/sample.ts:21`).
- Der sendes ingen mail, når den er klar. Workeren stopper ved betalingsmuren uden at give besked (`apps/worker/src/writing/writing.processor.ts:139`).

### 3. Vi lover mere, end vi leverer

- "Download bogen" står som fordel ved købet på web og mobil (`apps/app/src/pages/book/sample.tsx:396`, `apps/mobile/src/features/sample/unlock.tsx:9`). I menuen er punktet gråt og virker ikke (`apps/app/src/components/book/book-menu.tsx:83`).
- Prissiden siger, at man betaler, "når bogen er skrevet" (`apps/web/lib/content.ts:390` og `:424`). Kun kapitel 1 er skrevet før betaling.
- Synlige pladsholdere i fortrydelse, refusion og abonnement (`apps/web/lib/content.ts:264`, `:406`, `:434`).
- Et gavebevis til 249 kr. "gælder til én bog med lydbog", men en livshistorie er 20 sider og koster 298 kr. Uden ekstra sider på gaven mangler modtageren 49 kr.

## 3. Scorekort og konceptvurdering

| Område | Score | Begrundelse |
|---|---|---|
| Historiernes kvalitet | 7 | Klare regler, tjek af hver påstand, dommer og helhedslæsning. Den smagsprøve, vi læste, var konkret og på godt dansk. Men 32 påstande uden fundet støtte står tilbage i 13 af 38 kapitler, og ingen får dem at se. |
| Lydens kvalitet | 5 | Egen stemme, danske tal og tekst, der følger lyden. Ida og Mads er standardstemmer, som ifølge koden stadig skal lyttes igennem på dansk (`elevenlabs.ts:21`). Der lægges ingen pause ind mellem titel og afsnit (`mp3.ts:18`). Ikke lyttet igennem. |
| Tid til første "wow" | 3 | Ca. 40-70 minutters tale før de første 34 sekunder. |
| Pris ift. værdi | 6 | 249 kr. er rimeligt for bog og lydbog. Det er gratis at fortælle, tjekke fakta og høre smagsprøven. Uden fil eller tryk føles det mindre som en bog. |
| Grunde til at komme tilbage | 3 | Kun to bogmails: skrevet og klar (`book-mail-content.ts:24`). Ingen påmindelse om et halvt interview eller en ubrugt gave. |
| Tillid, stabilitet og fejl | 4 | Godt: samtykke, kladder, ét køb ad gangen, webhook som sandhed. Skidt: oplæsning, der går i stå, og løfter, der ikke passer. |
| Hastighed og AI-pris | 8 | 29-52 kr. pr. færdig bog. Fire usolgte smagsprøver kostede 1,01-1,62 USD, ca. 7-11 kr. stykket. Loft på 15 USD til tekst. |

| Funktion | Dom | Hvorfor |
|---|---|---|
| Interview med stemmen | Behold | Kernen. Man skal kun tale. |
| Faktatjek og "Det har jeg ikke sagt" | Behold | Stærkeste grund til at stole på bogen. |
| Skrivning, dommer og rettelser | Behold | God nok. Brug ikke mere tid på prompts, før rigtige læsere har svaret. |
| Egen stemme | Forbedr | Det mest særlige ved Storvify, men den kan fejle efter betaling. |
| Ida og Mads | Forbedr | Vælg to stemmer, der er godkendt på dansk. |
| Smagsprøve | Forbedr | Kommer for sent, og ingen får besked. |
| Gavebevis | Forbedr | Rammer køberen godt, men prisen skal dække hele bogen. |
| Deling med familien | Forbedr | Virker, men først når bogen er helt færdig. |
| Webafspiller | Forbedr | Husker hverken sted eller hastighed. Det gør mobilappen. |
| Fire bogtyper | Behold | Tilføj ikke flere. |
| Abonnement på prissiden | Fjern | Ikke bygget, uden indhold, og låste bøger strider mod "Altid adgang". |
| Motor til sociale medier | Behold, men frys | Ca. 4.100 linjer i worker og api, mod ca. 580 til al oplæsning. Den sælger ikke, før produktet kan høres. |

## 4. Top 10 forbedringer

Indsats: S er under en dag, M er 1-5 dage, L er mere. Sorteret efter effekt i forhold til indsats. Tallene er vores skøn.

| # | Problem | Bevis | Løsning | Effekt | Indsats | Risiko |
|---|---|---|---|---|---|---|
| 1 | Betalt lydbog går i stå | `elevenlabs.ts:57`, `book-voicing.ts:71`, testbog siden 21. dec. | Stop straks ved afvist tekst, læs de andre kapitler, og giv admin "Prøv igen" | 5 | S | Lav. Det afviste afsnit skal stadig løses med kunden |
| 2 | Intet lydeksempel | `listen-page.tsx:15` | Læg ét ægte kapitel op med fortællerens ja | 5 | S | Kræver skriftligt samtykke til stemmen |
| 3 | Ingen besked om smagsprøven | `writing.processor.ts:139` | Send mailen "Dit første kapitel er klar" | 4 | S | Lav |
| 4 | Forkerte løfter og pladsholdere | `content.ts:264`, `:390`, `:406`, `:424`, `:434` | Ret teksterne, og fjern abonnementet | 4 | S | Fortrydelse bør læses af en jurist |
| 5 | Gaven dækker ikke en livshistorie | `packages/shared/src/pricing.ts:58`, `writing.ts:28` | To gavebeviser: en kort bog til 249 kr. og hele livet til 298 kr. | 3 | M | Modtageren af den korte gave betaler selv 49 kr., hvis de vælger hele livet |
| 6 | Webafspilleren glemmer | `player-context.tsx:40-45` | Gem sted og hastighed, og vis titel på låseskærmen | 3 | S | Lav |
| 7 | Ingen download | `book-menu.tsx:83`, `docs/DOMAIN.md:178` | PDF af bogen og mp3 pr. kapitel | 5 | M | PDF'en skal være pæn nok til at give væk |
| 8 | Usikre påstande skjules | `writing.processor.ts:174`, 32 fund i databasen | Markér afsnittet i gennemlæsningen: "Passer det her?" | 4 | M | For mange falske fund gør kunden utryg |
| 9 | Ingen påmindelser | Kun to bogmails, `book-mail-content.ts:24` | Én venlig mail efter 7 dages pause og én om en ubrugt gave | 4 | M | Må ikke føles som pres. Kræver afmelding |
| 10 | "Wow" kommer for sent | `memories.ts:122`, `docs/DOMAIN.md:97` | Et kort uddrag efter første emne | 5 | L | Uddraget kan være svagere end den færdige bog |

## 5. Quick wins på under en dag

1. Fjern "Download bogen" fra købet på web og mobil, og skjul menupunktet, til det virker.
2. Ret "når bogen er skrevet" til "når du har læst og hørt begyndelsen", på dansk og engelsk.
3. Fjern abonnementet og de synlige pladsholdere. Skjul "Hør et eksempel" i menuen, til lyden er der.
4. Ret "Din bog er klar" på en ubetalt bog til "Dit første kapitel er klar" (`apps/app/src/pages/library/library.tsx:319`).
5. Ret landingens "Kapitel 3 af 12". De færdige bøger har 5-6 kapitler (`apps/web/lib/content.ts:129`).
6. Ret "Godkend før tryk" (`content.ts:150`). Der er ikke noget tryk.
7. Lyt Ida og Mads igennem med tre danske kapitler, og skift dem, hvis de ikke holder.

## 6. Højst 3 større satsninger

**A. Hør dig selv efter ti minutter.** Efter første emne får man et kort uddrag med egen stemme.
*Billig test:* Lav uddraget i hånden for 5 fortællere efter første emne. Byg det kun, hvis mindst 4 vil fortælle videre samme uge.

**B. En trykt bog.** Landingen viser en bog, og en gave skal kunne pakkes ind.
*Billig test:* Når PDF'en findes, så få 3 bøger trykt hos et trykkeri og vis dem til 10 mulige købere med en konkret pris. Gå videre, hvis mindst 3 vil bestille.

**C. Familien stiller spørgsmål.** Datteren sender et spørgsmål, mor svarer med stemmen, og datteren får besked. Det giver både køber og fortæller en grund til at komme tilbage.
*Billig test:* Send spørgsmålene i hånden mellem 5 familier i to uger. Gå videre, hvis mindst 3 familier stadig svarer i uge to.

Grænserne er forslag, ikke branchetal.

## 7. Det skal vi ikke bygge

- **Abonnement.** Ingen har brug for det ved bog ét, og det gør et enkelt køb sværere at forstå.
- **Tekst ind fra Claude og ChatGPT (#156-164).** Det trækker væk fra stemmen og hjælper ikke fortællere på 60+.
- **Flere bogtyper, børneprofiler og NFC-kort (#55, #41, #25).** De eksisterende bogtyper er ikke prøvet af nok mennesker.
- **Offentlige bogsider (`/b/{slug}`).** Bøgerne er private. Invitation af familien er nok.
- **Mere til sociale medier og admin.** Undtagelsen er "Prøv igen" til oplæsningen.
- **Flere prompt-runder på mavefornemmelse.** Lad os selv læse de første betalte bøger, som planlagt i `docs/BOOK_PIPELINE.md:950`.

## 8. Plan for top 3

### 1. Oplæsningen må ikke gå i stå

**Filer:** `apps/worker/src/audio/elevenlabs.ts`, `apps/worker/src/audio/book-voicing.ts`, `apps/api/src/book-audio/`, kundesiden i `apps/admin/src/routes/`, `docs/BOOK_PIPELINE.md`.

1. Find det afviste afsnit i testbogen, og spørg ElevenLabs hvorfor. Request-id'et står i fejlen.
2. Skeln mellem afvist tekst og midlertidige fejl. Afvist tekst prøves ikke igen.
3. Markér kun det kapitel som fejlet, og læs resten op.
4. Skriv kapitel og afsnit i mailen til support.
5. Giv admin "Prøv igen", som lægger jobbet i kø. Kapitler med lyd springes allerede over.
6. Vis kunden en ærlig besked: "Vi kigger på ét kapitel og skriver til dig."

**Færdig når:**
- Afvises ét kapitel ud af seks, er de fem andre klar, og support har fået én mail.
- Bogen står ikke som færdig, før alle kapitler har lyd.
- "Prøv igen" laver kun de manglende kapitler.

**Test:** én workertest med en falsk ElevenLabs, der afviser ét kapitel, og én api-test af "Prøv igen". Prøv derefter testbogen, når I har sagt ja til lydudgiften.

**Besluttet:** Kunden må ændre det afviste afsnit eller springe det over i lyden. Se byggeplanen.

### 2. Et ægte lydeksempel

**Filer:** `apps/web/components/listen-page.tsx`, `apps/web/lib/content.ts`, `apps/web/public/audio/`.

1. Vælg en fortæller, og få skriftligt ja til at bruge stemme, tekst og navn på landingen.
2. Vælg 60-90 sekunder med en konkret scene. Lyt den igennem med to personer uden for teamet.
3. Læg filen op, sæt stien, og udfyld navn og kapiteltekst på begge sprog.
4. Link til eksemplet fra forsiden og gavesiden.

**Færdig når:**
- Lyden kan afspilles på mobil og computer på `/hoer-et-eksempel` og `/hear-an-example`.
- Der er ingen kantede parenteser på siden, og teksten passer til lyden.
- Samtykket er gemt og kan trækkes tilbage.

**Test:** ingen ny automatisk test, da det er indhold. Typecheck, build og afspilning i Safari og Chrome.

### 3. Mail, når smagsprøven er klar

**Filer:** `apps/worker/src/mail/book-mail-content.ts`, `apps/worker/src/mail/i18n/da.json` og `en.json`, `apps/worker/src/writing/writing.processor.ts`, `docs/STORY_FLOW.md`.

1. Tilføj mailen `sample` ved siden af `written` og `ready`: "Dit første kapitel er klar. Læs og hør det."
2. Send den, når kapitel 1 lige er skrevet, og bogen ikke er betalt.
3. Sørg for, at et job, der kører igen, ikke sender den to gange.
4. Link til bogen, som allerede åbner på det rigtige trin.

**Færdig når:**
- En ubetalt bog giver præcis én mail, også hvis jobbet kører igen.
- En bog betalt på forhånd får ikke mailen.
- Mailen findes på dansk og engelsk og antyder ikke, at brugeren selv skriver.

**Test:** én workertest af reglen "ubetalt bog giver én mail, også ved nyt forsøg". Send én testmail til jer selv, og åbn linket på en telefon.
