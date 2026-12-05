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
- **Udgivne opslag skal slettes i hånden** på Facebook og Instagram, på både
  den danske og den engelske profil. Admin gør det ikke selv endnu
  (`docs/RETENTION.md`, "Plan").
- Slettes bogen, gælder det samme.
- Vi svarer fortælleren, når det er gjort.

## Fiktivt indhold

Skabeloner og eksempler må bruge opdigtet tekst, når det ikke kan forveksles
med en rigtig kunde.

- Et opdigtet citat må aldrig stå med navn og alder, som om en kunde har sagt
  det. Brug "Eksempel fra en Storvify-bog" eller lignende.
- Opdigt aldrig anmeldelser, tal eller antal kunder.
- Claude må ikke opfinde citater i udkast (brand-hjernen) og citerer kun
  ordret fra bøger med samtykke.

## Musik, skrifter, billeder og video

- Kun det, vi har ret til at bruge kommercielt: egne fotos og optagelser,
  materiale med en licens, der tillader det, og musik fra Metas eget
  bibliotek eller en tjeneste med kommerciel licens.
- Skrifterne fra designsystemet (`docs/STYLEGUIDE.md`).
- Gem licensen eller kilden sammen med filen.
- Personer, der medvirker i en video eller på et foto, giver skriftligt
  samtykke før optagelsen, på samme måde som en fortæller (#144).
- Ingen AI-genererede billeder af mennesker, der kan forveksles med kunder.

## Tone og tekst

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
- Den, der godkender, tjekker opslaget mod reglerne her, også den engelske
  udgave.
- Er man i tvivl, udgives opslaget ikke, før gruppen har set det.

## Åbne spørgsmål

- Skal en fortæller, der er død, kunne optræde, hvis de efterladte siger ja?
  Forslaget her er nej.
- Hvem af os har adgang til den fælles mailboks, hvor samtykkerne gemmes?
- Skal annoncer kræve, at gruppen ser dem først, ud over almindelig
  godkendelse?
