# Regler for indhold på sociale medier

Hvad vi må poste på Storvifys profiler på Facebook og Instagram (dansk og
engelsk), og hvordan samtykke indhentes, gemmes og trækkes tilbage. Gælder
alle opslag: dem, Claude laver udkast til, dem, vi laver selv, stories,
video og annoncer. Udkast til #145; rettes, når gruppen har godkendt det.

Hvad der gemmes, og hvem der får det, står i `docs/RETENTION.md`. Tonen og
reglerne, Claude skriver udkast efter, står i brand-hjernen
(`packages/prompts/src/social-drafts.ts`). De to skal sige det samme som her.

## Det korte

1. Intet fra en rigtig kunde uden et skriftligt ja fra personen selv.
2. Samtykket registreres i admin, før opslaget laves.
3. Trækkes det tilbage, slettes opslaget.
4. Kun musik, skrifter, billeder og video, vi har ret til.
5. Varm og nærværende. Man fortæller med stemmen; ingen skriver selv.

## Kundernes indhold

**Kræver skriftligt samtykke:** alt, der kommer fra en rigtig bog eller en
rigtig person. Det er uddrag og citater fra bogen, bogens titel, fortællerens
navn, fotos, stemmen, anmeldelser og beskeder til os.

- **Samtykket gives af fortælleren**, altså den, historien handler om. Ikke af
  køberen, heller ikke når køberen er barn eller barnebarn og har betalt.
  Handler bogen om et barn, kommer samtykket fra forælderen. Kan en voksen
  fortæller ikke selv svare, bruger vi ikke bogen.
- **Hver ting kræver et ja for sig.** Admin har fire: bogens tekst, navnet,
  fotos og brug i annoncer. Et ja til teksten er ikke et ja til navnet.
- **Stemmen bruges aldrig**, heller ikke med samtykke. Den klonede stemme er
  kun til fortællerens egen bog (samtykke 1, `docs/DOMAIN.md`).
- **Andre personer i bogen** (ægtefælle, børn, naboer) har ikke givet
  samtykke. Deres navne og det, der kan genkende dem, fjernes fra et uddrag,
  før det bruges.
- **Anmeldelser og beskeder** må gengives ordret og uden navn, når personen
  har sagt ja. Med navn kun med et ja til navnet.
- **Ingen helbred, sygdom, tro, politik eller seksualitet** fra en bog i et
  opslag, heller ikke med samtykke. Det er følsomme oplysninger, og et
  uddrag kan vælges uden.

## Sådan indhentes og gemmes samtykket

1. Vi spørger fortælleren skriftligt (mail eller brev) og siger præcis, hvad
   vi vil bruge: hvilket uddrag, om navnet kommer med, hvilke profiler, og at
   opslaget er offentligt.
2. Fortælleren svarer skriftligt med et ja. Svaret gemmes i vores fælles
   mailboks og må ikke slettes, så længe opslaget findes.
3. Den, der fik svaret, registrerer samtykket i admin under Marketing →
   Samtykker: bogen, hvem der gav det, datoen for svaret og hvad det dækker.
4. Først derefter kan bogen vælges i et opslag. Api'en afviser et opslag med
   en bog uden et aktivt samtykke til bogens tekst, og workeren tjekker det
   igen lige før udgivelsen.

## Når samtykket trækkes tilbage

- Den, der får beskeden, trækker samtykket tilbage i admin samme dag. Så
  kan opslag med bogen ikke længere gemmes eller udgives, heller ikke dem,
  der allerede er godkendt.
- Workeren sletter straks de udgivne opslag om bogen hos Meta, på både
  Facebook og Instagram og på begge profiler, og så opslaget og filerne i
  admin. Det samme sker inden for en time, når bogen slettes.
- Kan Meta ikke slette et opslag, kommer der en besked i Google Chat med et
  link. Så slettes det i hånden, og workeren rydder op ved næste kørsel.
- Vi svarer fortælleren, når det er gjort.

## Fiktivt indhold

Skabeloner og eksempler må bruge opdigtet tekst, når det ikke kan forveksles
med en rigtig kunde.

- Et opdigtet citat må aldrig stå med navn og alder, som om en kunde har sagt
  det. Brug "Eksempel fra en Storvify-bog" eller lignende.
- Opdigt aldrig anmeldelser, tal eller antal kunder.
- Claude må ikke opfinde citater i udkast (brand-hjernen) og citerer kun
  ordret fra bøger med samtykke. Claude nævner ikke fortællerens navn, citerer
  kun steder uden andre genkendelige personer og bruger intet følsomt fra
  bogen.
- Ugens lyd-reel ("Lyt med") er et opdigtet uddrag i første person, læst op
  af en af vores faste stemmer (Ida eller Mads), aldrig en kundes klonede
  stemme. Videoen siger "Eksempel fra en Storvify-bog", og teksten til
  opslaget siger, at det er et eksempel. Ingen navne, alder eller noget
  følsomt i uddraget.

## Musik, skrifter, billeder og video

- Kun det, vi har ret til at bruge kommercielt: egne fotos og optagelser,
  materiale med en licens, der tillader det, og musik fra Metas eget
  bibliotek eller en tjeneste med kommerciel licens.
- Skrifterne fra designsystemet (`docs/STYLEGUIDE.md`).
- Gem licensen eller kilden sammen med filen. Fotos i biblioteket (Marketing
  → Bibliotek, fanen Fotos) har kilde og evt. link; en grafik, AI'en har lavet
  med et foto, har fotoets id i filnavnet (`ai-<id>-…`).
- AI'ens grafik bruger kun fotos fra vores eget bibliotek. Vi uploader dem
  selv; Unsplash og Pexels er sat på pause. Et billede og en reel har altid
  et foto (besluttet 7. dec. 2026); en karrusel har et på første slide, når
  et passer. Lydopslag får aldrig foto.
  Fotos markeret premium (stjernen i admin) vælger AI'en hellere end andre,
  når de passer lige så godt, men aldrig et, der passer dårligere.
  Købte fotos fra iStock er premium fra start; læg linket til købet i
  fotoets link-felt, så licensen kan findes.
  Styling (fade, beskæring, farvetone) sker i grafikken; fotoet selv ændres
  ikke. Claude vælger en opsætning pr. opslag (overlay, split, album,
  mærkat eller typografi). Teksten dækker aldrig ansigter eller det
  centrale i fotoet: ved overlay står den nederst med en fade fra bunden og
  logoet øverst til højre, og
  en reel med mennesker får altid split (fotoet øverst, teksten under).
  Baggrunden er kun bordeaux eller creme, aldrig koral, og et logo lavet til
  baggrunden (bordeaux på creme) går forud for et til begge.
- Flux må kun fjerne en forstyrrende ting, udvide billedet til formatet eller
  justere lys eller årstid, aldrig på et foto med mennesker. Et ægthedstjek
  afviser redigeringer, der ændrer for meget eller ligner AI; så bruges
  originalen. Det gør den også, hvis redigeringen fejler teknisk. Google
  Chat-beskeden skelner mellem de to. I admin kan man skifte tilbage til
  originalen.
- Mennesker på fotos er tilladt, men en person på et foto er aldrig en
  kunde: intet navn, ingen alder, intet citat, og teksten antyder det ikke.
- Personer, der medvirker i en video eller på et foto, giver skriftligt
  samtykke før optagelsen, på samme måde som en fortæller (#144).
- Ingen AI-genererede billeder af mennesker, der kan forveksles med kunder.

### Logoer og elementer

Bibliotek har også fanerne **Logoer** og **Elementer** (`brand_assets`,
filerne i `social-media` under `brand/`). Den, der uploader, skriver
beskrivelsen og vælger baggrund (lys, mørk, begge) og for elementer
placering: **accent** (lille, hvor den koralfarvede streg står) eller
**backdrop** (stort og svagt bag teksten, kun uden foto). Claude vælger
logovariant og evt. elementer pr. opslag; koden bruger altid et logo, der kan
ses på baggrunden, og ignorerer et valg, der ikke passer. Claude vælger også,
hvor tydeligt et element står, i faste trin: accenten 50, 75 eller 100 %,
backdrop 12, 18 eller 28 % (standard 100 % og 18 %). Uden logoer står
"Storvify" som tekst. Bucket'en tillader `image/svg+xml` (migrationen
`0091_brand_assets_svg`). En SVG åbnet direkte fra bucket'en kan køre scripts
på Supabase-domænet; det accepteres, fordi kun vi uploader, og domænet ikke har
app-cookies.

## Tone og tekst

- Overskriften er krogen: en genkendelig situation, et konkret spørgsmål
  eller en lille overraskelse. Aldrig vores navn eller en floskel.
- Én idé pr. opslag, og konkret frem for abstrakt (det første job,
  køkkenbordet) i stedet for "minder" i al almindelighed.
- Få ord på grafikken. Teksten under opslaget forklarer, og dens første
  sætning skal kunne stå alene; slut med et spørgsmål eller en blid
  opfordring.
- En reel viser én linje ad gangen under overskriften, med accent øverst og
  logo nederst hele vejen.

- Varm, rolig, ærlig og nærværende. Rørende uden at være sentimental.
- Man fortæller med stemmen, og AI skriver bogen. Skriv aldrig noget, der
  antyder, at fortælleren skriver selv.
- Fortælleren er primært over 60. Skriv aldrig "70+" eller noget, der gør
  fortælleren gammel eller skrøbelig.
- Ingen pres: ikke "køb nu" eller "sidste chance". En frist, fx for julen,
  må gerne nævnes som en oplysning.
- Ingen tankestreger. Højst tre hashtags, til sidst.
- Den engelske profil er til UK og Europa: britisk engelsk og storvify.com.

## Hvem gør hvad

- Claude laver udkast hver torsdag. Et menneske godkender hvert opslag i
  admin, før det udgives; intet udgives automatisk uden godkendelse.
- Udkastene laves i to trin. Først finder Claude som kreativ direktør på
  dobbelt så mange koncepter, som der er tidspunkter, uden formatregler, så de
  ikke bliver for trygge. Jev vælger dem, der er mest overraskende og
  samtidig til at forstå uden at kende Storvify (kampagnerne får op til
  halvdelen af pladserne), og Claude skriver dem ud med alle regler.
- Claude skriver tre bud på hvert opslag. Koden og Jev sorterer dem fra, der
  har tankestreger, flere end tre hashtags, "70+", lyder som reklame,
  presser, antyder at fortælleren skriver selv, eller nævner noget følsomt,
  og dem, hvor grafikken ikke giver mening alene (man forstår den kun med
  opslagsteksten).
  Af resten vælger Jev det, en voksen, der tænker på en gave til sin mor eller
  far, mest ville stoppe op ved. Består intet bud, står det i beskeden i
  Google Chat. Det er et net under brand-hjernen, ikke en erstatning for
  godkendelsen.
- Vores smag styrer udkastene. Et afvist udkast kan få en grund (for kryptisk,
  for sælgende, for kedeligt, tekst på mennesker, grimt design) og en note, og
  ethvert opslag kan få "Mere af det her" (stjernen i modalen eller
  højreklik). De seneste 20 kommer med til den kreative direktør og skribenten,
  og Jev sorterer bud fra, der gentager en afvist fejl. Listen og knappen til
  at fjerne noget står under "Det har AI'en lært" på Denne uge.
- Den, der godkender, tjekker opslaget mod reglerne her, også den engelske
  udgave.
- Er man i tvivl, udgives opslaget ikke, før gruppen har set det.
- Kommentarer på opslagene hentes hvert kvarter til admin (Sociale medier,
  Kommentarer), hvor Claude har foreslået et svar. En af os retter forslaget
  og trykker "Svar", eller trykker "Intet svar". Intet svar sendes
  automatisk. Claude lover intet, der ikke står i brand-hjernen, og henviser
  til support@storvify.com; spørg aldrig om kontaktoplysninger i en
  offentlig kommentar.

### Lav med AI i editoren

"Nyt opslag" starter med **Lav med AI**: skriv en idé, vælg evt. format
(billede, reel, karrusel), og tryk **Lav indhold**. Workeren laver ét opslag
med samme brand-hjerne, tre bud, Jev og fotobibliotek som ugens udkast
(1-2 minutter). Editoren fyldes ud, og vi retter, vælger tid (**Næste ledige
tid** foreslår næste tomme tidsrum) og gemmer som altid. **Upload selv** er
den gamle editor. I Idébanken åbner **Lav opslag** editoren med idéen
udfyldt; idéen markeres brugt, når opslaget gemmes. Ingen audio herfra.

## Åbne spørgsmål

- Skal en fortæller, der er død, kunne optræde, hvis de efterladte siger ja?
  Forslaget her er nej.
- Hvem af os har adgang til den fælles mailboks, hvor samtykkerne gemmes?
- Skal annoncer kræve, at gruppen ser dem først, ud over almindelig
  godkendelse?
