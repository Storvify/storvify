# Giv bogen videre: til juristen, og tekster, der venter på svaret

**27. dec. 2026:** Marc har besluttet ikke at spørge en jurist. Funktionen er slået
til, og teksterne i afsnit 2 er sat ind. Resten står, som det blev skrevet.

Udkast skrevet 26. dec. 2026.

## 1. Brev til juristen

> Hej
>
> Storvify interviewer et menneske om livet, og AI skriver en bog ud fra
> svarene. Bogen kan læses op med fortællerens egen klonede stemme. I dag slettes
> bogen 30 dage efter, at fortælleren har slettet sin konto.
>
> Vi vil lade fortælleren give en færdig bog videre til en bestemt person i
> familien, når kontoen slettes. Personen skal selv sige ja inden de 30 dage.
> Ellers slettes bogen. "Slet den også" står som et lige så tydeligt valg, og
> intet er valgt på forhånd. Den nye ejer kan læse, lytte, dele, give videre og
> slette, men ikke ændre. Svar, optagelser, stemmeprøve og fakta om fortælleren
> slettes altid.
>
> Fortælleren sætter selv dette flueben:
>
> *"Jeg siger ja til, at bogen og oplæsningen gives videre, også det personlige og
> min stemme"*
>
> Under fluebenet står linket "Læs, hvad du siger ja til". Det åbner denne tekst:
>
> - **Hvornår.** Den, du vælger, kan overtage bogen, når din konto slettes, eller
>   hvis du dør. Personen skal selv sige ja først.
> - **Det følger med.** Bogen og oplæsningen af den, også når den er læst op med en
>   kopi af din stemme. Bogen rummer det personlige, du har fortalt, fx om helbred
>   eller tro.
> - **Det kan personen.** Læse og lytte, dele bogen med familien, give den videre
>   og slette den. Personen kan ikke ændre den.
> - **Det sletter vi.** Dine svar, dine optagelser og prøven af din stemme.
> - **Hvis du fortryder.** Så længe du har din konto, kan du ændre dit valg. Er
>   bogen givet videre, kan du skrive til support@storvify.com og få den slettet.
>
> Vi har fem spørgsmål:
>
> 1. **Følsomme oplysninger.** Bogen kan rumme helbred og tro og handle om andre
>    mennesker. Er fluebenet og linket nok til, at vi må gemme bogen hos den nye ejer, når
>    fortællerens konto er væk? Hvad mangler der ellers? Og hvordan kan
>    fortælleren trække det tilbage bagefter?
> 2. **Stemmen.** Samtykket til stemmen falder væk med kontoen, og stemmeprøven
>    slettes. Må den færdige lydbog med den klonede stemme følge med bogen? Hvis
>    ikke, lader vi kun teksten følge med.
> 3. **Apple og Google** kræver, at en slettet konto også sletter brugerens data.
>    Er det foreneligt med kravet, når fortælleren selv vælger at give bogen
>    videre og lige så let kan slette den?
> 4. **Dem, der allerede har en konto.** Vores samtykke til fortællingen siger i
>    dag: "Du trækker samtykket tilbage ved at slette din konto. Så sletter vi
>    dine svar, det, der er skrevet ned, og dine bøger." Er det nok, at vi retter
>    teksten og spørger, når kontoen slettes, eller skal alle sige ja igen?
>
> 5. **Valgt på forhånd og ved dødsfald.** Når bogen deles, kan fortælleren vælge,
>    hvem der skal passe på den bagefter, med dette flueben: *"Jeg siger ja til, at
>    {navn} kan overtage min bog og oplæsningen, også det personlige og min
>    stemme"* og samme link til forklaringen. Er det nok til,
>    at vi giver bogen til personen efter et dødsfald, og hvilken dokumentation
>    skal vi se?
>
> Vi vil også gerne vide, om udkastene til teksterne nedenfor kan bruges.

Har fortælleren ikke valgt nogen, er det stadig uafklaret, hvem der må bestemme
over bogen efter et dødsfald (spørgsmål 2 i spec'en). Det kan stilles samtidig.

## 2. Tekster, der skal rettes

Sættes ind i samme ændring som `HANDOVER_ENABLED = true`, ikke før. Ellers lover
siderne noget, der ikke findes. Må lydbogen ikke følge med, udgår "og
oplæsningen" / "and its audiobook" i alle fire.

### Privatlivspolitikken, "Hvor længe" (`packages/shared/src/legal.ts`)

Nyt afsnit efter det om at slette kontoen:

- **da:** Kan din familie læse en færdig bog, kan du vælge at give den videre til en
  af dem, når du sletter din konto. Så gemmer vi bogen og oplæsningen, også det
  personlige i den, hos den nye ejer, hvis personen siger ja, før din konto
  slettes. Den nye ejer kan dele og slette bogen, men ikke ændre den. Dine svar,
  optagelser og din stemmeprøve slettes altid.
- **en:** If your family can read a finished book, you can choose to pass it on to one
  of them when you delete your account. We then keep the book and its audiobook,
  including the personal parts, with the new owner if they say yes before your
  account is deleted. The new owner can share and delete the book, but not change
  it. Your answers, recordings and voice sample are always deleted.

I afsnittet lige før ændres "dine bøger" til "de bøger, du ikke giver videre"
("your books" til "the books you do not pass on"), og "familiens adgang til dine
bøger" til "familiens adgang til dem" ("your family's access to them").

### Vilkårene, "Dit indhold" (samme fil)

- **da:** Giver du en bog videre, når du sletter din konto, bestemmer den nye ejer
  over den. Du kan fortryde, så længe du kan genåbne kontoen. Derefter kan du skrive til os og få
  bogen slettet. Den nye ejer må dele bogen med familien, men ikke offentliggøre
  bogen eller oplæsningen af den.
- **en:** If you pass a book on when you delete your account, the new owner decides
  over it. You can change your mind for as long as you can reopen the account. After that you can
  write to us and have the book deleted. The new owner may share the book with the
  family, but may not publish the book or its audiobook.

### Samtykket til fortællingen, "Sådan trækker du det tilbage" (samme fil)

- **da:** Du trækker samtykket tilbage ved at slette din konto. Så sletter vi dine
  svar, det, der er skrevet ned, og dine bøger. En færdig bog bliver kun gemt, hvis
  du selv vælger at give den videre.
- **en:** You withdraw your consent by deleting your account. We then delete your
  answers, the transcripts and your books. A finished book is only kept if you
  choose to pass it on.

Samme ændring i politikkens afsnit "Dine samtykker". Om versionen af samtykket
skal op, afhænger af svaret på spørgsmål 4.

### `/slet-konto` og `/delete-account` (`apps/web/lib/content.ts`)

"Dine bøger, svar og optagelser" deles i to punkter:

- **da:** "Dine svar og optagelser" og "De bøger, du ikke giver videre"
- **en:** "Your answers and recordings" and "The books you do not pass on"

Nyt punkt under "Det gemmer vi" / "What we keep":

- **da, Bøger, du giver videre:** Kan familien læse en færdig bog, kan du give den
  til en af dem, når du sletter kontoen. Siger personen ikke ja inden 30 dage,
  slettes bogen.
- **en, Books you pass on:** If your family can read a finished book, you can give it
  to one of them when you delete your account. If they do not say yes within 30
  days, the book is deleted.

## 3. Når svaret er ja

1. Ret teksterne ovenfor på begge sprog, og sæt datoen `updated` i `legal.ts`.
2. Udgiv api og worker, så web. Mobilappen til sidst, når den er godkendt.
3. Prøv hele vejen med to testkonti.
4. Sæt `HANDOVER_ENABLED = true` i sin egen ændring.
