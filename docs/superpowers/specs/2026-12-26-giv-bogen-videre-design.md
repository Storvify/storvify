# Giv bogen videre: forslag

**Godkendt af Marc 26. dec. 2026** (vej A). Intet er bygget. Del 2 af
`2026-12-22-slet-konto-design.md` og et svar på den første halvdel af
Storvify/storvify#129.

## Problemet

Slettes en konto, forsvinder dens bøger straks for alle og er væk for altid
efter 30 dage. Det er rigtigt, når fortælleren selv vil slettes. Det er forkert,
når en pårørende rydder op efter et dødsfald. Familien får en mail, men kan
ikke redde bogen.

Gør ingen noget, når fortælleren dør, bliver bogen, og familien kan stadig læse
og lytte. Men ingen kan passe på den, fx dele den med et nyt barnebarn.

## Tre veje

| Vej | Fordel | Ulempe |
|---|---|---|
| **A. Giv den færdige bog videre (anbefalet)** | Bogen har altid en ansvarlig, og resten af fortællerens data slettes | Kræver en ny rolle og et ja fra den, der overtager |
| B. Bogen lever videre uden ejer | Ingen skal gøre noget | Ingen kan slette eller dele den, og vi ligger med følsomme data uden en ansvarlig |
| C. Kun en tydeligere advarsel og hjælp fra support | Hurtigst | Løser intet, når skaden er sket, og alt bliver håndarbejde |

## Sådan virker A

### Når fortælleren sletter sin konto

Har kontoen en færdig bog, som mindst én i familien kan læse, kommer der et
spørgsmål før det nuværende ark:

> **Hvad skal der ske med din bog?**
> ○ Giv den videre til … (vælg en i familien)
> ○ Slet den også

Intet er valgt på forhånd, og de to valg står lige tydeligt. Er der flere
færdige bøger, vælges der for hver. Ufærdige bøger slettes altid. Har ingen
adgang til bogen, ser arket ud som i dag.

1. Kontoen lukkes som i dag. Den, der er valgt, får en mail: "{navn} vil give
   dig bogen {titel}", og siger ja eller nej i appen.
2. I de 30 dage kan familien stadig læse bogen. Åbner fortælleren kontoen igen,
   er alt som før, og valget er væk.
3. På dag 30 skifter bogen ejer, hvis der er sagt ja. Alt andet slettes.
4. Er der sagt nej eller ikke svaret, slettes bogen. Fortælleren får det at
   vide i påmindelsen 7 dage før, og den valgte får også en påmindelse.

### Hvad følger med

| Følger med | Slettes |
|---|---|
| Kapitlerne, titlen og omslaget | Svar og transskriptioner |
| Den færdige lydbog, også med klonet stemme (se "Til juristen") | Stemmeprøven og samtykket til stemmen |
| Familiens adgang | Fakta, disposition, skrivebrief og ønsker til ændringer |
| | Konto, profil, kredit og samtykke til markedsføring |

Købet bevares uden navn som i dag.

### Hvad den nye ejer må

Læse og lytte, dele bogen med familien, fjerne adgang, give bogen videre igen
og slette den. Ikke rette i teksten, skrive nye kapitler eller lave ny lyd.
Det er fortællerens ord, og de skal blive stående.

### Når fortælleren dør

- **Arving på forhånd:** Under "Inviter familie" kan fortælleren vælge "Hvem skal passe
  på bogen efter dig?". Det kan ændres når som helst og giver ingen ekstra
  adgang, før bogen er givet videre.
- **Efter dødsfaldet** skriver familien til support. Vi ser dokumentation, og
  bogen gives til arvingen fra admin. Uden en valgt arving kan familien blive
  ved med at læse, men ingen overtager, før juristen har sagt, hvem der må.
- **Er kontoen allerede lukket,** siger mailen til familien, at de skal skrive
  til os inden datoen, hvis fortælleren er død. Vi kan så stoppe sletningen.
  Aldrig uden dokumentation, for ellers kunne familien omgøre en levende
  fortællers valg.

## Rækkefølge

1. **Giv videre ved sletning.** Fjerner den største risiko, når en konto bliver
   lukket. Kan udgives, når juristen har svaret på 1, 3 og 4 nedenfor.
2. **Arving og dødsfald.** Valget under "Inviter familie", knappen i admin og linjen i
   mailen. Kræver også svar på 2.

Ikke med: skrive videre på bogen, serier over flere generationer (resten af
#129) og ny lyd med en afdøds stemme (#130).

## Teknik

- **Trinnet "færdig" må ikke afhænge af det slettede.** Det regnes i dag ud fra
  opsætning, story bible, disposition og skrivning (`states()` og `toBook()` i
  `books.service.ts`). `books.handed_over_at` skal give trinnet `ready`
  direkte, ellers forsvinder bogen for familien, når svarene slettes.
- **Overdragelsen** gemmes i en tabel (bog, modtager, tidspunkt for valg og
  svar), så intet sker før dag 30, og en genåbning kun sletter rækken.
- **`closeAccount`** sætter ikke `deleted_at` på en bog med en overdragelse. I
  den daglige oprydning skifter `books.creator_id` til den nye ejer, og
  råmaterialet slettes, før kontoen slettes (`creator_id` er `restrict`).
- **Nye rettigheder uden en ny værdi i `role`.** `BookRoleSchema` kender kun
  `creator` og `recipient`, så en ny værdi får ældre mobilapps til at afvise
  hele biblioteket. Api'en sender `recipient` og et nyt felt `keeper: true`.
  Gamle apps viser bogen til læsning.
- **Steder, der bruger `creator_id`:** stemmen til lydjob, omkostninger og
  statistik. En overdraget bog må ikke starte AI- eller lydjob eller tælle som
  den nye ejers egen produktion.
- `docs/RETENTION.md`, `docs/DOMAIN.md`, privatlivspolitikken, vilkårene og
  `/slet-konto` ændres i samme omgang.

## Til juristen

1. **Følsomme oplysninger:** Bogen kan rumme helbred, tro og andre mennesker.
   Hvad skal fortælleren sige ja til, for at vi må beholde den hos en ny ejer?
2. **Afdøde:** Databeskyttelsesloven § 2, stk. 5 lader reglerne gælde i 10 år
   efter dødsfaldet
   ([danskelove.dk](https://danskelove.dk/databeskyttelsesloven/2)). Hvem må
   bestemme over bogen imens, og hvilken dokumentation skal vi se?
   Datatilsynet omtaler kun pårørendes ret for
   [afdøde børn](https://www.datatilsynet.dk/regler-og-vejledning/indsigt-i-afdoede-boerns-oplysninger);
   vi har ikke fundet en regel om voksne.
3. **Stemmen:** Må den færdige lydbog leve videre, når samtykket til stemmen
   falder væk med kontoen? Hvis ikke, følger kun teksten med.
4. **Apple og Google** kræver, at en slettet konto også sletter brugerens data,
   hos [Apple](https://developer.apple.com/support/offering-account-deletion-in-your-app/)
   også det, der er delt med andre. Ingen af de sider, vi har læst, nævner
   overdragelse. Derfor skal "Slet den også" altid være et lige så let valg.

## Skal besluttes

1. Er vej A den rigtige? Anbefaling: ja.
2. Må den nye ejer rette i bogen? Anbefaling: nej.
3. Skal bogen slettes, hvis den valgte ikke svarer? Anbefaling: ja, for vi kan
   ikke give nogen et ansvar, de ikke har sagt ja til.
