import {
  ACCOUNT_REOPEN_DAYS,
  BASE_PAGES,
  extraPagesPrice,
  GIFT_BOOKS,
  SOURCE_POST_DAYS,
  SUPPORT_EMAIL,
  type Locale,
} from '@storvify/shared';
import { ENV } from 'varlock/env';

export const siteUrl: Record<Locale, string> = {
  da: ENV.WEB_URL_DA,
  en: ENV.WEB_URL_EN,
};

// Gavesidens adresse pr. sprog. Mappenavnene under app/[locale] skal hedde det samme.
export const giftSlug: Record<Locale, string> = { da: 'gave', en: 'gift' };

// Ankeret, der åbner indløs-modalen på alle landingens sider (#indlos).
// storvify.dk/indlos og storvify.com/redeem sender hertil.
export const redeemHash: Record<Locale, string> = { da: 'indlos', en: 'redeem' };

// Undersidernes adresser pr. sprog, efter samme regel som giftSlug.
export const pageSlug = {
  how: { da: 'saadan-virker-det', en: 'how-it-works' },
  listen: { da: 'hoer-et-eksempel', en: 'hear-an-example' },
  price: { da: 'priser', en: 'pricing' },
  deleteAccount: { da: 'slet-konto', en: 'delete-account' },
  contact: { da: 'kontakt', en: 'contact' },
} as const satisfies Record<string, Record<Locale, string>>;
export type Subpage = keyof typeof pageSlug;

// Prisen på et gavebevis, som den står på siden og i produktdata til delinger
// og ønskelister. Den rigtige pris er Stripes (STRIPE_PRICE_ID); ændres den
// dér, skal den også ændres her.
export const giftPrice = { amount: 249, currency: 'DKK' } as const;

// Gaven, der dækker en bog om hele livet.
const lifeGiftAmount = giftPrice.amount + extraPagesPrice(GIFT_BOOKS.life);

// Så mange sekunder springer eksempelafspilleren (example-player.tsx) frem og tilbage.
export const SKIP_SECONDS = 15;

// Tekst i [klammer] er pladsholdere fra designet, der endnu ikke har en værdi.
export const content = {
  da: {
    title: 'Storvify – Bevar livshistorier som bog og lydbog',
    description: 'Fortæl din historie i et interview, og få den skrevet som en smuk bog med lyd.',
    login: 'Log ind',
    toApp: 'Mine bøger',
    home: 'Storvify forside',
    nav: {
      label: 'Hovedmenu',
      how: 'Sådan virker det',
      listen: 'Hør et eksempel',
      gift: 'Giv som gave',
      price: 'Priser',
      open: 'Menu',
      close: 'Luk menu',
      skip: 'Spring til indhold',
    },
    hero: {
      heading: ['Enhver historie fortjener', 'at leve videre'],
      lead: 'Fortæl din historie i en naturlig samtale. Storvify stiller de rigtige spørgsmål, lytter og samler dine minder til en bog og lydbog, familien kan bevare.',
      cta: 'Begynd din historie',
      bookTitle: 'Det, jeg vil give videre',
    },
    question: {
      heading: 'Stil et spørgsmål i aften',
      lead: 'Det er sådan nogle spørgsmål, Storvify stiller. Tag et med hjem, og spørg en, du holder af.',
      next: 'Et andet spørgsmål',
      send: 'Send spørgsmålet',
      copied: 'Spørgsmålet er kopieret',
    },
    how: {
      lead: 'Du behøver ikke skrive et eneste ord. Du fortæller, og vi gør resten.',
      // De tre små scener over trinene (components/how-steps.tsx).
      scene: {
        question: 'Hvordan mødte du Erik?',
        chapter: 'Kapitel 3',
        chapterTitle: 'Da jeg mødte Erik',
        excerpt:
          'Det var til høstfesten i 1962. Han kunne ikke danse, men han blev ved med at spørge.',
        listen: 'Hør kapitlet',
      },
      steps: [
        {
          title: '1. Fortæl',
          body: 'Tal frit, når det passer dig. Storvify stiller spørgsmål, der vækker minderne, og spørger ind, ligesom et godt menneske ville.',
        },
        {
          title: '2. Saml',
          body: 'Dine fortællinger bliver til sammenhængende kapitler, skrevet i dine egne ord og med din egen tone.',
        },
        {
          title: '3. Del videre',
          body: 'Del bogen og lydbogen med familien, så historien kan læses og høres i mange år.',
        },
      ],
    },
    video: {
      heading: 'Fortalt én gang. Hørt hele livet.',
      lead: 'Bogen bliver også en lydbog med den stemme, der fortalte den. Så kan historien høres igen og igen, også ved sengetid.',
      play: 'Afspil videoen',
      pause: 'Sæt videoen på pause',
    },
    gift: {
      heading: 'Giv mor, far eller bedste chancen for at fortælle',
      lead: 'Begynd din egen historie, eller køb et gavebevis og giv det videre. Den, der får gaven, fortæller i sit eget tempo.',
      from: 'Fra',
      price: `${giftPrice.amount},-`,
      priceNote: 'For en personlig bog om et liv.',
      buyGift: 'Giv som gave',
      toLabel: 'Hvem skal have den?',
      fromLabel: 'Hvem er den fra?',
      cardLabel: 'Et gavebevis fra {from} til {to}',
    },
    listen: {
      heading: 'Bogen kan læses op af dig',
      lead: 'Hvis du siger ja, lærer Storvify din stemme at kende, så lydbogen bliver læst op af dig. Børnebørnene kan høre historien, som du ville fortælle den.',
      consent: 'Din stemme bruges kun med dit samtykke, og du kan trække det tilbage.',
    },
    app: {
      heading: 'Fortæl, hvor du er',
      lead: 'Hent Storvify på telefonen, og tal, når minderne dukker op. I lænestolen, på gåturen eller ved køkkenbordet.',
      phoneLabel: 'Skærmbillede af Storvify-appen, mens et kapitel bliver læst op',
      // Lydbogsafspilleren i telefonen. Bogen og kapitlet er de samme som i "Sådan virker det".
      player: {
        playingFrom: 'Afspiller fra',
        listen: 'Lyt',
        text: 'Tekst',
        chapterTitle: 'Da jeg mødte Erik',
        chapterMeta: 'Kapitel 3 af 5 · Læst op med din stemme',
        showText: 'Vis hele teksten',
        lines: [
          'Det var til høstfesten i 1962.',
          'Han kunne ikke danse, men han blev ved med at spørge.',
        ],
      },
      appStore: 'Hent i App Store',
      googlePlay: 'Hent på Google Play',
    },
    trust: {
      heading: 'Din historie er din',
      items: [
        {
          title: 'Du ejer din historie',
          body: 'Optagelser og bog tilhører dig, og du kan slette dem.',
        },
        {
          title: 'Stemme kun med samtykke',
          body: 'Din stemme bruges kun, hvis du siger ja, og du kan trække samtykket tilbage.',
        },
        { title: 'Godkend først', body: 'Du læser og retter kapitlerne, før bogen er færdig.' },
        {
          title: 'Bruges ikke til andet',
          body: 'Din stemme og dine fortællinger bliver ikke brugt til videreudvikling.',
        },
        { title: 'Data ligger i EU', body: 'Optagelser og tekst opbevares i EU.' },
        { title: 'Dansk ejet', body: 'Storvify er en dansk virksomhed.' },
      ],
    },
    faq: {
      heading: 'Det spørger mange om',
      writeQ: 'Skal jeg kunne skrive?',
      writeA: 'Nej. Du fortæller med stemmen, og Storvify skriver bogen ud fra det, du siger.',
      giftQ: 'Hvordan virker gavebeviset?',
      giftSteps: [
        'Du skriver modtagerens navn og vælger, om gavebeviset skal sendes på mail på en bestemt dag, eller om du vil printe det og give det i hånden.',
        'Du logger ind eller opretter en konto og betaler med kort. Der er én pris for en bog med lydbog.',
        'Vælger du mail, får modtageren gavebeviset på den dag og det klokkeslæt, du har valgt. Vælger du print, får du en PDF med en QR-kode og en kode.',
        'Modtageren åbner linket, scanner QR-koden eller skriver koden på storvify.com/indlos og logger ind eller opretter en konto.',
        'Gaven betaler modtagerens bog. De fortæller i deres eget tempo, og du får en mail, når gaven er indløst.',
      ],
      appQ: 'Kan jeg bruge Storvify uden appen?',
      appA: 'Ja. Du kan bruge Storvify uden at hente appen.',
    },
    giftPage: {
      title: 'Giv en livshistorie i gave – Storvify',
      // Varens navn i produktdata, fx på en ønskeliste.
      productName: 'Gavebevis til en bog om dit liv',
      description:
        'Giv mor, far eller bedste et gavebevis på en bog om deres liv. De fortæller med stemmen, og familien får en bog og en lydbog.',
      heading: 'En gave, der bliver til en bog om deres liv',
      lead: 'Giv mor, far eller bedste chancen for at fortælle. De taler, Storvify skriver, og familien får både en bog og en lydbog.',
      buy: 'Køb gavebevis',
      howLink: 'Sådan foregår det',
      card: {
        label: 'Et gavebevis fra Storvify til mor',
        title: 'Gavebevis',
        to: 'Til',
        toName: 'Mor',
        from: 'Fra',
        fromName: 'Sofie',
        // Sloganet på kortet, delt som i appen (gifts.card.slogan1 og slogan2).
        slogan1: 'Din historie fortjener',
        slogan2: 'at leve videre.',
      },
      how: {
        heading: 'Fra gave til bog i tre trin',
        steps: [
          {
            title: '1. Du køber gavebeviset',
            body: 'Du betaler og får gavebeviset med det samme. Vi kan sende det på mail til modtageren på en dag, du vælger, eller du kan printe det som PDF og give det i hånden.',
          },
          {
            title: '2. De fortæller i deres eget tempo',
            body: 'Med koden kommer de i gang på telefon, tablet eller computer. Storvify stiller spørgsmålene, og de svarer med stemmen.',
          },
          {
            title: '3. Bogen er klar til familien',
            body: 'Fortællingerne bliver til kapitler i deres egne ord. Bogen kan også læses op med deres egen stemme.',
          },
        ],
      },
      easy: {
        heading: 'Kan mor finde ud af det?',
        lead: 'Ja. Kan hun tale i telefon, kan hun bruge Storvify.',
        items: [
          {
            title: 'Man skal kun tale',
            body: 'Der er intet at skrive. Storvify spørger, og man svarer med stemmen, som i en samtale.',
          },
          {
            title: 'På telefon, tablet eller computer',
            body: 'Det virker på den skærm, man allerede bruger.',
          },
          {
            title: 'I sit eget tempo',
            body: 'Man kan holde pause og fortsætte en anden dag, lige hvor man slap.',
          },
          {
            title: 'De bestemmer over bogen',
            body: 'Intet bliver færdigt, før de selv har læst og godkendt kapitlerne.',
          },
        ],
      },
      includes: {
        heading: 'En bog og en lydbog om et liv',
        items: [
          'En bog om deres liv, skrevet i deres egne ord',
          'En lydbog, der kan læses op med deres egen stemme',
          'Optagelser og tekst, der opbevares i EU',
        ],
        priceNote: `En kort bog koster ${giftPrice.amount} kr. En bog om hele livet koster ${lifeGiftAmount} kr. Begge er med lydbog.`,
        delivery:
          'Du vælger mail eller print. På mail sender vi gavebeviset til modtageren på den dag og det klokkeslæt, du vælger, op til et år frem. Til print får du en PDF med en QR-kode og en kode.',
      },
      faq: {
        heading: 'Spørgsmål om gaven',
        items: [
          {
            q: 'Hvor lang tid tager det at lave bogen?',
            a: 'Det bestemmer de selv. De fortæller, når det passer dem, og når de har fortalt nok, skriver Storvify bogen.',
          },
          {
            q: 'Skal de have en konto?',
            a: 'Ja, de opretter en gratis konto, når de bruger koden. Det tager et par minutter.',
          },
          {
            q: 'Kan jeg give den til en, der er under 18?',
            a: 'Ja, fra 15 år. Send gavebeviset til den unges mail. Det betaler for bogen, og det kan også bruges i appen.',
          },
          {
            q: 'Hvor længe gælder gavebeviset?',
            a: 'Det gælder i 3 år fra den dag, du køber det.',
          },
          { q: 'Hvad hvis gaven ikke bliver brugt?', a: 'Gavebeviset gælder i 3 år. Er det ikke indløst, kan du skrive til os om at få pengene tilbage.' },
          {
            q: 'Kan jeg selv se eller høre bogen bagefter?',
            a: 'Ikke automatisk. Bogen tilhører den, der fortæller, og de bestemmer selv, hvem de vil dele den med. Du får en mail, når gaven er indløst.',
          },
        ],
      },
      finalHeading: 'Giv dem chancen for at fortælle',
    },
    howPage: {
      title: 'Sådan virker Storvify – fra samtale til bog',
      description:
        'Du fortæller med stemmen, Storvify stiller spørgsmålene og skriver bogen i dine egne ord. Sådan foregår det, trin for trin.',
      heading: 'Du fortæller. Storvify skriver bogen.',
      lead: 'Du behøver ikke skrive et eneste ord. Storvify stiller spørgsmålene, lytter og gør dine svar til kapitler i dine egne ord.',
      listenLink: 'Hør et eksempel',
      // Samtalen i toppen: et eksempel på, hvordan Storvify spørger ind.
      talk: {
        label: 'Et eksempel på en samtale med Storvify',
        question: 'Hvordan mødte du Erik?',
        answer: 'Det var til høstfesten i 1962. Han kunne ikke danse.',
        followUp: 'Men han spurgte dig alligevel?',
      },
      stepsHeading: 'Fra samtale til bog i tre trin',
      easy: {
        heading: 'Kan du tale i telefon, kan du bruge Storvify',
        items: [
          {
            title: 'Du skal kun tale',
            body: 'Der er intet at skrive. Storvify spørger, og du svarer med stemmen, som i en samtale.',
          },
          {
            title: 'På telefon, tablet eller computer',
            body: 'Det virker på den skærm, du allerede bruger, også uden appen.',
          },
          {
            title: 'I dit eget tempo',
            body: 'Du kan holde pause og fortsætte en anden dag, lige hvor du slap.',
          },
          {
            title: 'Du bestemmer over bogen',
            body: 'Du læser og retter kapitlerne, før bogen er færdig.',
          },
        ],
      },
      faq: {
        heading: 'Det spørger mange om',
        items: [
          {
            q: 'Skal jeg kunne skrive?',
            a: 'Nej. Du fortæller med stemmen, og Storvify skriver bogen ud fra det, du siger.',
          },
          {
            q: 'Hvor lang tid tager det?',
            a: 'Det bestemmer du selv. Du fortæller, når det passer dig, og når du har fortalt nok, skriver Storvify bogen.',
          },
          {
            q: 'Kan jeg rette i bogen?',
            a: 'Ja. Du læser kapitlerne og retter dem, før bogen er færdig.',
          },
          {
            q: 'Kan jeg bruge Storvify uden appen?',
            a: 'Ja. Du kan bruge Storvify uden at hente appen.',
          },
        ],
      },
      finalHeading: 'Hvilken historie vil du give videre?',
    },
    listenPage: {
      title: 'Hør et eksempel – Storvify',
      description:
        'Lyt til et uddrag af en Storvify-bog, læst op med den stemme, der fortalte det.',
      heading: 'Sådan lyder en historie, der lever videre',
      lead: 'Lyt til et uddrag af en Storvify-bog, læst op med den stemme, der fortalte det. Sådan kan børnebørnene høre historien, som den blev fortalt.',
      // Under afspilleren på forsiden, til siden med teksten.
      readLink: 'Læs med i teksten',
      player: {
        play: 'Afspil uddraget',
        pause: 'Sæt på pause',
        back: `${SKIP_SECONDS} sekunder tilbage`,
        forward: `${SKIP_SECONDS} sekunder frem`,
        position: 'Hvor langt du er i uddraget',
      },
      read: {
        heading: 'I egne ord, med egen tone',
        lead: 'Storvify skriver ud fra det, der bliver sagt. Ordene, humoren og pauserne er fortællerens egne.',
      },
      finalHeading: 'Hvilken historie skal din familie kunne høre?',
    },
    pricePage: {
      title: 'Priser – Storvify',
      description: `En bog med lydbog koster fra ${giftPrice.amount} kr. for ${BASE_PAGES} sider. Du vælger selv, hvor lang bogen skal være.`,
      heading: 'Du betaler for bogen, ikke for at fortælle',
      lead: 'Det koster intet at oprette en konto og begynde. Når du har fortalt, vælger du, hvor lang bogen skal være.',
      // Toppen: prisen og det, der er med i den.
      priceNote: `for en bog med lydbog på ${BASE_PAGES} sider`,
      included: [
        'En bog om dit liv, skrevet i dine egne ord',
        'En lydbog, der kan læses op med din egen stemme',
        'Du læser og retter kapitlerne, før bogen er færdig',
      ],
      picker: {
        label: 'Hvor lang skal bogen være?',
        pages: 'sider',
        currency: 'kr.',
        base: `Bog og lydbog på ${BASE_PAGES} sider`,
        // {pages} og {amount} sættes ind af prisvælgeren.
        breakdown: `${BASE_PAGES} sider og {pages} sider mere til {amount} kr.`,
        note: 'Når du har fortalt, foreslår Storvify en længde. Du vælger den, når du køber bogen.',
      },
      steps: {
        heading: 'Sådan regnes prisen',
        base: `${BASE_PAGES} sider med lydbog`,
        extra: (pages: number) => `${pages} sider mere`,
        note: 'Trinene kan lægges sammen, og du får altid den billigste kombination. Alle priser er inkl. moms.',
      },
      ways: {
        heading: 'Til dig selv eller som gave',
        self: {
          title: 'Fortæl din egen historie',
          body: 'Du opretter en konto og begynder, når det passer dig. Du betaler med kort, når du har læst og hørt begyndelsen.',
          from: 'Fra',
        },
        gift: {
          title: 'Giv den som gave',
          body: 'Gavebeviset sendes på mail på en dag, du vælger, eller printes som PDF. Det gælder i 3 år.',
          cta: 'Køb gavebevis',
        },
      },
      library: {
        heading: 'Plads til hele familiens historier',
        lead: 'Dine bøger ligger i dit bibliotek, hvor du kan læse og lytte, når du vil. Bøger, du giver væk, tæller ikke med.',
        free: { title: 'Op til 2 bøger', body: 'Plads til dine første to bøger er med i prisen.' },
        monthly: {
          title: '3 bøger eller flere',
          unit: 'kr. om måneden',
          body: '[Hvad er med i abonnementet ud over plads til bøgerne?]',
        },
        yearly: {
          title: 'Betal for et år',
          unit: 'kr. om året',
          body: 'Samme abonnement, betalt én gang om året.',
        },
        kept: 'En betalt bog bliver aldrig slettet. Stopper abonnementet, bliver bøger ud over de to låst, og de åbner igen, når du starter det op.',
      },
      faq: {
        heading: 'Spørgsmål om prisen',
        items: [
          {
            q: 'Koster det mere, hvis jeg fortæller meget?',
            a: `Det koster ikke noget at fortælle. Prisen afhænger af, hvor lang bogen bliver. ${BASE_PAGES} sider er med i grundprisen, og du kan gøre bogen længere i trin.`,
          },
          {
            q: 'Hvornår betaler jeg?',
            a: 'Når du har læst og hørt begyndelsen af din bog. Resten bliver skrevet, når du har betalt. Du betaler med kort.',
          },
          {
            q: 'Skal jeg have et abonnement?',
            a: 'Kun hvis du har mere end to bøger i dit bibliotek. Bøger, du giver væk, tæller ikke med.',
          },
          {
            q: 'Hvor længe gælder gavebeviset?',
            a: 'Det gælder i 3 år fra den dag, du køber det.',
          },
          {
            q: 'Kan jeg fortryde?',
            a: 'Du har 14 dages fortrydelsesret. Beder du os gå i gang med bogen med det samme, bortfalder den, når vi går i gang. Det bekræfter du ved købet.',
          },
        ],
      },
      finalHeading: 'Enhver historie fortjener at leve videre',
    },
    redeem: {
      link: 'Indløs gavekort',
      giftPagePrompt: 'Har du fået et gavekort?',
      giftPageLink: 'Indløs',
      close: 'Luk',
      title: 'Indløs dit gavekort',
      lead: 'Koden står nederst på gavekortet eller i mailen, du har fået.',
      label: 'Kode fra gavekortet',
      hint: 'Store og små bogstaver er lige gode.',
      submit: 'Vis gaven',
      invalid: 'Koden har 12 tegn, fx ABCD-EFGH-2345.',
      unknown: 'Vi kan ikke finde den kode. Tjek, at den er skrevet rigtigt.',
      tooMany: 'For mange forsøg. Prøv igen om en time.',
      error: 'Noget gik galt. Prøv igen om lidt.',
      taken: 'Gavekortet er allerede indløst.',
      cancelled: 'Gavekortet er annulleret og kan ikke indløses.',
      expired: 'Gavekortet udløb {date}.',
      giftTitle: 'En gave til dig',
      cardLabel: 'Gavekort til {to} fra {from}',
      validUntil: 'Kan indløses til og med {date}.',
      redeem: 'Indløs gaven',
      next: 'Derefter logger du ind eller opretter en konto.',
      back: 'Prøv en anden kode',
    },
    footer: {
      heading: 'Din historie venter på at blive fortalt',
      copyright: '© 2026 Storvify. Alle rettigheder forbeholdes.',
      label: 'Sidefod',
      socialLabel: 'Storvify på sociale medier',
      privacy: 'Privatliv',
      terms: 'Vilkår',
      otherLanguage: 'English',
      cookies: 'Cookies',
    },
    cookies: {
      title: 'Vi værner om dit privatliv',
      body: 'Vi bruger nødvendige cookies, så siden virker. Med dit samtykke bruger vi også cookies til markedsføring. Du kan altid ændre dit valg.',
      privacy: 'Privatlivspolitik',
      customize: 'Indstillinger',
      accept: 'Accepter',
      decline: 'Afvis',
      settings: {
        title: 'Cookieindstillinger',
        body: 'Vælg, hvad vi må bruge. Du kan altid ændre dit valg under Cookies nederst på siden.',
        necessaryTitle: 'Nødvendige',
        necessaryBody: 'Husker dit cookievalg, og om du er logget ind. Kan ikke slås fra.',
        alwaysOn: 'Altid til',
        marketingTitle: 'Markedsføring',
        marketingBody: `Cookies fra Meta, så vi kan måle, om vores annoncer på Facebook og Instagram virker. Kommer du fra et af vores opslag, husker vi også opslaget i ${SOURCE_POST_DAYS} dage, så vi kan se, hvilke opslag der fører til et køb.`,
        save: 'Gem valg',
        acceptAll: 'Accepter alle',
        close: 'Luk',
      },
    },
    deleteAccountPage: {
      title: 'Slet din konto – Storvify',
      description: 'Sådan sletter du din konto hos Storvify, og det sker der med dine data.',
      heading: 'Slet din konto hos Storvify',
      steps: {
        heading: 'Sådan gør du',
        items: [
          'Log ind på my.storvify.com eller i appen.',
          'Gå til Indstillinger, og vælg Konto.',
          'Tryk på Slet ud for Slet konto, og bekræft.',
        ],
        cta: 'Gå til din konto',
      },
      undo: {
        heading: `Du kan fortryde i ${ACCOUNT_REOPEN_DAYS} dage`,
        body: 'Kontoen lukkes med det samme. Vil du have den tilbage, logger du ind og vælger Genåbn konto. Så er dine bøger der igen.',
      },
      deleted: {
        heading: `Det sletter vi efter ${ACCOUNT_REOPEN_DAYS} dage`,
        items: [
          'Din profil',
          'Dine bøger, svar og optagelser',
          'Din stemme',
          'Familiens adgang til dine bøger',
          'Ubrugt kredit',
        ],
        note: 'Det kan ikke gendannes. Der kan gå op til 30 dage mere, før det også er væk i vores sikkerhedskopier.',
      },
      kept: {
        heading: 'Det gemmer vi',
        items: [
          {
            heading: 'Dine køb i mindst 5 år',
            body: 'Det kræver loven af vores regnskab. Vi gemmer dem uden dit navn, din mail og bogens titel.',
          },
          {
            heading: 'Gaver, du har købt',
            body: 'De gælder stadig, når din konto er slettet. Derfor gemmer vi modtagerens navn og mail, det navn, du skrev som afsender, og din hilsen.',
          },
        ],
      },
    },
    contactPage: {
      title: 'Skriv til os – Storvify',
      description: 'Har du spørgsmål til Storvify? Skriv til os, så hjælper vi dig.',
      heading: 'Skriv til os',
      lead: 'Har du et spørgsmål, eller er noget gået galt? Skriv, så svarer vi på mail inden for 2 hverdage.',
      answers: {
        heading: 'Måske er svaret her',
        how: 'Sådan virker Storvify',
        price: 'Hvad koster en bog?',
        redeem: 'Indløs et gavekort',
        deleteAccount: 'Slet din konto',
      },
      form: {
        emailHint: 'Har du en konto, så brug den mail, du logger ind med.',
        name: 'Navn',
        email: 'Mail',
        message: 'Din besked',
        submit: 'Send besked',
        required: 'Udfyld feltet.',
        emailInvalid: 'Skriv en gyldig mail.',
        tooMany: 'Du har sendt mange på kort tid. Prøv igen om en time.',
        error: `Det gik ikke at sende. Prøv igen om lidt, eller skriv til ${SUPPORT_EMAIL}.`,
        sentTitle: 'Tak for din besked',
        sentText: 'Vi svarer til {email} inden for 2 hverdage.',
      },
    },
    legal: {
      back: 'Til forsiden',
      highlights: {
        privacy: [
          'Efter GDPR',
          'Data opbevares i EU',
          'Annoncecookies kun med dit ja',
          'Du kan få alt slettet',
        ],
        terms: [
          'Din historie er din',
          'Stemme kun med samtykke',
          'Stop, når du vil',
          'Dansk ret gælder',
        ],
      },
      question: 'Har du spørgsmål? Vi svarer gerne.',
      write: 'Skriv til os',
    },
    notFound: {
      title: 'Siden findes ikke – Storvify',
      eyebrow: 'Fejl 404',
      heading: 'Her mangler et kapitel',
      lead: 'Siden, du leder efter, findes ikke. Måske er linket gammelt, eller der har sneget sig en stavefejl ind.',
      home: 'Til forsiden',
      gift: 'Se gavebeviset',
    },
  },
  en: {
    title: 'Storvify – Preserve life stories as books and audiobooks',
    description:
      'Tell your story in an interview and get it written as a beautiful book with audio.',
    login: 'Log in',
    toApp: 'My books',
    home: 'Storvify home',
    nav: {
      label: 'Main menu',
      how: 'How it works',
      listen: 'Hear an example',
      gift: 'Give as a gift',
      price: 'Pricing',
      open: 'Menu',
      close: 'Close menu',
      skip: 'Skip to content',
    },
    hero: {
      heading: ['Every story deserves', 'to live on'],
      lead: 'Tell your story in a natural conversation. Storvify asks the right questions, listens and gathers your memories into a book and audiobook your family can keep.',
      cta: 'Start your story',
      bookTitle: 'What I want to pass on',
    },
    question: {
      heading: 'Ask a question tonight',
      lead: 'These are the kind of questions Storvify asks. Take one with you, and ask someone you love.',
      next: 'Another question',
      send: 'Send the question',
      copied: 'The question is copied',
    },
    how: {
      lead: "You don't have to write a single word. You talk, and we do the rest.",
      scene: {
        question: 'How did you meet Erik?',
        chapter: 'Chapter 3',
        chapterTitle: 'When I met Erik',
        excerpt: "It was at the harvest dance in 1962. He couldn't dance, but he kept asking.",
        listen: 'Hear the chapter',
      },
      steps: [
        {
          title: '1. Tell',
          body: 'Speak freely, whenever it suits you. Storvify asks questions that bring back memories and follows up, just like a good listener would.',
        },
        {
          title: '2. Gather',
          body: 'Your stories become connected chapters, written in your own words and your own tone.',
        },
        {
          title: '3. Pass on',
          body: 'Share the book and audiobook with your family, so the story can be read and heard for years to come.',
        },
      ],
    },
    video: {
      heading: 'Told once. Heard for a lifetime.',
      lead: 'The book also becomes an audiobook in the voice that told it, so the story can be heard again and again, even at bedtime.',
      play: 'Play the video',
      pause: 'Pause the video',
    },
    gift: {
      heading: 'Give mum, dad or grandma the chance to tell their story',
      lead: 'Start your own story, or buy a gift card and pass it on. Whoever receives it tells their story at their own pace.',
      from: 'From',
      price: `${giftPrice.amount},-`,
      priceNote: 'For a personal book about a life.',
      buyGift: 'Give as a gift',
      toLabel: 'Who is it for?',
      fromLabel: 'Who is it from?',
      cardLabel: 'A gift card from {from} to {to}',
    },
    listen: {
      heading: 'The book can be read aloud by you',
      lead: 'If you say yes, Storvify learns your voice, so the audiobook is read by you. Your grandchildren can hear the story the way you would tell it.',
      consent: 'Your voice is only used with your consent, and you can withdraw it.',
    },
    app: {
      heading: 'Tell your story wherever you are',
      lead: 'Get Storvify on your phone and talk when the memories come back. In the armchair, on a walk or at the kitchen table.',
      phoneLabel: 'Screenshot of the Storvify app while a chapter is read aloud',
      player: {
        playingFrom: 'Playing from',
        listen: 'Listen',
        text: 'Text',
        chapterTitle: 'When I met Erik',
        chapterMeta: 'Chapter 3 of 5 · Read in your voice',
        showText: 'Show the full text',
        lines: ['It was at the harvest dance in 1962.', "He couldn't dance, but he kept asking."],
      },
      appStore: 'Download on the App Store',
      googlePlay: 'Get it on Google Play',
    },
    trust: {
      heading: 'Your story is yours',
      items: [
        {
          title: 'You own your story',
          body: 'Recordings and book belong to you, and you can delete them.',
        },
        {
          title: 'Voice only with consent',
          body: 'Your voice is only used if you say yes, and you can withdraw your consent.',
        },
        {
          title: 'You approve it first',
          body: 'You read and correct the chapters before the book is finished.',
        },
        {
          title: 'Not used for anything else',
          body: 'Your voice and your stories are not used for further development.',
        },
        { title: 'Data stays in the EU', body: 'Recordings and text are stored in the EU.' },
        { title: 'Danish owned', body: 'Storvify is a Danish company.' },
      ],
    },
    faq: {
      heading: 'What people often ask',
      writeQ: 'Do I need to be able to write?',
      writeA:
        'No. You tell your story with your voice, and Storvify writes the book from what you say.',
      giftQ: 'How does the gift card work?',
      giftSteps: [
        "You write the recipient's name and choose whether the gift card is emailed on a specific day, or whether you print it and hand it over yourself.",
        'You log in or create an account and pay by card. There is one price for a book with an audiobook.',
        'If you choose email, the recipient gets the gift card on the day and time you picked. If you choose print, you get a PDF with a QR code and a code.',
        'The recipient opens the link, scans the QR code or enters the code at storvify.com/redeem, and logs in or creates an account.',
        "The gift pays for the recipient's book. They tell their story at their own pace, and you get an email when the gift is redeemed.",
      ],
      appQ: 'Can I use Storvify without the app?',
      appA: 'Yes. You can use Storvify without downloading the app.',
    },
    giftPage: {
      title: 'Give a life story as a gift – Storvify',
      productName: 'Gift card for a book about your life',
      description:
        'Give mum, dad or grandma a gift card for a book about their life. They tell it by voice, and the family gets a book and an audiobook.',
      heading: 'A gift that becomes a book about their life',
      lead: 'Give mum, dad or grandma the chance to tell their story. They talk, Storvify writes, and the family gets both a book and an audiobook.',
      buy: 'Buy a gift card',
      howLink: 'How it works',
      card: {
        label: 'A Storvify gift card for mum',
        title: 'Gift card',
        to: 'To',
        toName: 'Mum',
        from: 'From',
        fromName: 'Sophie',
        slogan1: 'Your story deserves',
        slogan2: 'to live on.',
      },
      how: {
        heading: 'From gift to book in three steps',
        steps: [
          {
            title: '1. You buy the gift card',
            body: 'You pay and get the gift card right away. We can email it to the recipient on a day you choose, or you can print it as a PDF and hand it over yourself.',
          },
          {
            title: '2. They tell their story at their own pace',
            body: 'With the code they get started on a phone, tablet or computer. Storvify asks the questions, and they answer by voice.',
          },
          {
            title: '3. The book is ready for the family',
            body: 'Their stories become chapters in their own words. The book can also be read aloud in their own voice.',
          },
        ],
      },
      easy: {
        heading: 'Can mum manage it?',
        lead: 'Yes. If she can talk on the phone, she can use Storvify.',
        items: [
          {
            title: 'All you do is talk',
            body: 'There is nothing to type. Storvify asks, and you answer by voice, like in a conversation.',
          },
          {
            title: 'On a phone, tablet or computer',
            body: 'It works on the screen you already use.',
          },
          {
            title: 'At your own pace',
            body: 'You can take a break and carry on another day, right where you left off.',
          },
          {
            title: 'They decide over the book',
            body: 'Nothing is finished until they have read and approved the chapters themselves.',
          },
        ],
      },
      includes: {
        heading: 'A book and an audiobook about a life',
        items: [
          'A book about their life, written in their own words',
          'An audiobook that can be read aloud in their own voice',
          'Recordings and text stored in the EU',
        ],
        priceNote: `A short book costs DKK ${giftPrice.amount}. A book about a whole life costs DKK ${lifeGiftAmount}. Both include an audiobook.`,
        delivery:
          'You choose email or print. By email, we send the gift card to the recipient on the day and time you choose, up to a year ahead. For print, you get a PDF with a QR code and a code.',
      },
      faq: {
        heading: 'Questions about the gift',
        items: [
          {
            q: 'How long does it take to make the book?',
            a: 'That is up to them. They tell their story when it suits them, and when they have told enough, Storvify writes the book.',
          },
          {
            q: 'Do they need an account?',
            a: 'Yes, they create a free account when they use the code. It takes a couple of minutes.',
          },
          {
            q: 'Can I give it to someone under 18?',
            a: "Yes, from the age of 15. Send the gift card to the young person's email. It pays for the book and can also be used in the app.",
          },
          {
            q: 'How long is the gift card valid?',
            a: 'It is valid for 3 years from the day you buy it.',
          },
          { q: 'What if the gift is never used?', a: 'The gift card is valid for 3 years. If it has not been redeemed, you can write to us about getting your money back.' },
          {
            q: 'Can I see or hear the book afterwards?',
            a: 'Not automatically. The book belongs to the person telling it, and they decide who to share it with. You get an email when the gift is redeemed.',
          },
        ],
      },
      finalHeading: 'Give them the chance to tell their story',
    },
    howPage: {
      title: 'How Storvify works – from conversation to book',
      description:
        'You tell your story with your voice, Storvify asks the questions and writes the book in your own words. Here is how it works, step by step.',
      heading: 'You talk. Storvify writes the book.',
      lead: "You don't have to write a single word. Storvify asks the questions, listens and turns your answers into chapters in your own words.",
      listenLink: 'Hear an example',
      talk: {
        label: 'An example of a conversation with Storvify',
        question: 'How did you meet Erik?',
        answer: 'It was at the harvest dance in 1962. He couldn’t dance.',
        followUp: 'But he asked you anyway?',
      },
      stepsHeading: 'From conversation to book in three steps',
      easy: {
        heading: 'If you can talk on the phone, you can use Storvify',
        items: [
          {
            title: 'You only need to talk',
            body: 'There is nothing to write. Storvify asks, and you answer with your voice, like in a conversation.',
          },
          {
            title: 'On phone, tablet or computer',
            body: 'It works on the screen you already use, also without the app.',
          },
          {
            title: 'At your own pace',
            body: 'You can take a break and continue another day, right where you left off.',
          },
          {
            title: 'You decide over the book',
            body: 'You read and correct the chapters before the book is finished.',
          },
        ],
      },
      faq: {
        heading: 'What people often ask',
        items: [
          {
            q: 'Do I need to be able to write?',
            a: 'No. You tell your story with your voice, and Storvify writes the book from what you say.',
          },
          {
            q: 'How long does it take?',
            a: 'That is up to you. You talk whenever it suits you, and when you have told enough, Storvify writes the book.',
          },
          {
            q: 'Can I make changes to the book?',
            a: 'Yes. You read the chapters and correct them before the book is finished.',
          },
          {
            q: 'Can I use Storvify without the app?',
            a: 'Yes. You can use Storvify without downloading the app.',
          },
        ],
      },
      finalHeading: 'Which story do you want to pass on?',
    },
    listenPage: {
      title: 'Hear an example – Storvify',
      description:
        'Listen to an excerpt from a Storvify book, read aloud by the voice that told it.',
      heading: 'This is what a story sounds like when it lives on',
      lead: 'Listen to an excerpt from a Storvify book, read aloud by the voice that told it. This is how the grandchildren can hear the story, the way it was told.',
      // Under afspilleren på forsiden, til siden med teksten.
      readLink: 'Read along (translated from Danish)',
      player: {
        play: 'Play the excerpt',
        pause: 'Pause',
        back: `Back ${SKIP_SECONDS} seconds`,
        forward: `Forward ${SKIP_SECONDS} seconds`,
        position: 'How far you are in the excerpt',
      },
      read: {
        heading: 'In their own words, in their own tone',
        lead: 'Storvify writes from what is said. The words, the humour and the pauses belong to the storyteller.',
      },
      finalHeading: 'Which story should your family be able to hear?',
    },
    pricePage: {
      title: 'Pricing – Storvify',
      description: `A book with an audiobook costs from DKK ${giftPrice.amount} for ${BASE_PAGES} pages. You choose how long the book should be.`,
      heading: 'You pay for the book, not for telling your story',
      lead: 'Creating an account and getting started costs nothing. Once you have told your story, you choose how long the book should be.',
      priceNote: `for a book with an audiobook of ${BASE_PAGES} pages`,
      included: [
        'A book about your life, written in your own words',
        'An audiobook that can be read aloud in your own voice',
        'You read and correct the chapters before the book is finished',
      ],
      picker: {
        label: 'How long should the book be?',
        pages: 'pages',
        currency: 'DKK',
        base: `Book and audiobook of ${BASE_PAGES} pages`,
        breakdown: `${BASE_PAGES} pages plus {pages} more pages for DKK {amount}`,
        note: 'Once you have told your story, Storvify suggests a length. You choose it when you buy the book.',
      },
      steps: {
        heading: 'How the price adds up',
        base: `${BASE_PAGES} pages with audiobook`,
        extra: (pages: number) => `${pages} more pages`,
        note: 'Steps can be combined, and you always get the lowest combination. All prices include VAT.',
      },
      ways: {
        heading: 'For yourself or as a gift',
        self: {
          title: 'Tell your own story',
          body: 'You create an account and start whenever it suits you. You pay by card once you have read and heard the beginning.',
          from: 'From',
        },
        gift: {
          title: 'Give it as a gift',
          body: 'The gift card is emailed on a day you choose, or printed as a PDF. It is valid for 3 years.',
          cta: 'Buy a gift card',
        },
      },
      library: {
        heading: "Room for the whole family's stories",
        lead: 'Your books live in your library, where you can read and listen whenever you like. Books you give away do not count.',
        free: { title: 'Up to 2 books', body: 'Room for your first two books is included.' },
        monthly: {
          title: '3 books or more',
          unit: 'DKK per month',
          body: '[What does the subscription include besides room for the books?]',
        },
        yearly: {
          title: 'Pay for a year',
          unit: 'DKK per year',
          body: 'The same subscription, paid once a year.',
        },
        kept: 'A paid book is never deleted. If the subscription stops, books beyond the first two are locked, and they open again when you restart it.',
      },
      faq: {
        heading: 'Questions about pricing',
        items: [
          {
            q: 'Does it cost more if I talk a lot?',
            a: `Talking costs nothing. The price depends on how long the book becomes. ${BASE_PAGES} pages are included in the base price, and you can make the book longer in steps.`,
          },
          {
            q: 'When do I pay?',
            a: 'Once you have read and heard the beginning of your book. The rest is written after you have paid. You pay by card.',
          },
          {
            q: 'Do I need a subscription?',
            a: 'Only if you have more than two books in your library. Books you give away do not count.',
          },
          {
            q: 'How long is the gift card valid?',
            a: 'It is valid for 3 years from the day you buy it.',
          },
          {
            q: 'Can I cancel?',
            a: 'You have a 14-day right of withdrawal. If you ask us to start on the book right away, it ends when we start. You confirm this when you buy.',
          },
        ],
      },
      finalHeading: 'Every story deserves to live on',
    },
    redeem: {
      link: 'Redeem a gift card',
      giftPagePrompt: 'Received a gift card?',
      giftPageLink: 'Redeem',
      close: 'Close',
      title: 'Redeem your gift card',
      lead: 'The code is at the bottom of the gift card or in the email you received.',
      label: 'Code from the gift card',
      hint: 'Upper and lower case both work.',
      submit: 'Show the gift',
      invalid: 'The code has 12 characters, e.g. ABCD-EFGH-2345.',
      unknown: "We can't find that code. Check that it's typed correctly.",
      tooMany: 'Too many attempts. Please try again in an hour.',
      error: 'Something went wrong. Please try again shortly.',
      taken: 'This gift card has already been redeemed.',
      cancelled: 'This gift card has been cancelled and cannot be redeemed.',
      expired: 'This gift card expired on {date}.',
      giftTitle: 'A gift for you',
      cardLabel: 'Gift card for {to} from {from}',
      validUntil: 'Can be redeemed until {date}.',
      redeem: 'Redeem the gift',
      next: "Next, you'll log in or create an account.",
      back: 'Try another code',
    },
    footer: {
      heading: 'Your story is waiting to be told',
      copyright: '© 2026 Storvify. All rights reserved.',
      label: 'Footer',
      socialLabel: 'Storvify on social media',
      privacy: 'Privacy',
      terms: 'Terms',
      otherLanguage: 'Dansk',
      cookies: 'Cookies',
    },
    cookies: {
      title: 'We value your privacy',
      body: 'We use necessary cookies to make the site work. With your consent, we also use cookies for marketing. You can change your choice at any time.',
      privacy: 'Privacy policy',
      customize: 'Settings',
      accept: 'Accept',
      decline: 'Reject',
      settings: {
        title: 'Cookie settings',
        body: 'Choose what we may use. You can change your choice anytime under Cookies at the bottom of the page.',
        necessaryTitle: 'Necessary',
        necessaryBody:
          'Remembers your cookie choice and whether you are signed in. Cannot be turned off.',
        alwaysOn: 'Always on',
        marketingTitle: 'Marketing',
        marketingBody: `Cookies from Meta, so we can measure whether our ads on Facebook and Instagram work. If you come from one of our posts, we also remember the post for ${SOURCE_POST_DAYS} days, so we can see which posts lead to a purchase.`,
        save: 'Save choice',
        acceptAll: 'Accept all',
        close: 'Close',
      },
    },
    deleteAccountPage: {
      title: 'Delete your account – Storvify',
      description: 'How to delete your Storvify account, and what happens to your data.',
      heading: 'Delete your Storvify account',
      steps: {
        heading: 'How to do it',
        items: [
          'Log in at my.storvify.com or in the app.',
          'Go to Settings and choose Account.',
          'Press Delete next to Delete account, and confirm.',
        ],
        cta: 'Go to your account',
      },
      undo: {
        heading: `You can change your mind for ${ACCOUNT_REOPEN_DAYS} days`,
        body: 'Your account closes right away. If you want it back, log in and choose Reopen account. Your books will be there again.',
      },
      deleted: {
        heading: `What we delete after ${ACCOUNT_REOPEN_DAYS} days`,
        items: [
          'Your profile',
          'Your books, answers and recordings',
          'Your voice',
          'Your family’s access to your books',
          'Any unused credit',
        ],
        note: 'It cannot be restored. It can take up to 30 more days before it is gone from our backups too.',
      },
      kept: {
        heading: 'What we keep',
        items: [
          {
            heading: 'Your purchases for at least 5 years',
            body: 'The law requires this for our accounting records. We keep them without your name, your email or the book’s title.',
          },
          {
            heading: 'Gifts you have bought',
            body: 'They are still valid after your account is deleted. That is why we keep the recipient’s name and email, the sender name you wrote and your message.',
          },
        ],
      },
    },
    contactPage: {
      title: 'Write to us – Storvify',
      description: 'Questions about Storvify? Write to us and we will help you.',
      heading: 'Write to us',
      lead: 'Do you have a question, or has something gone wrong? Write to us, and we will reply by email within 2 working days.',
      answers: {
        heading: 'Maybe the answer is here',
        how: 'How Storvify works',
        price: 'What does a book cost?',
        redeem: 'Redeem a gift card',
        deleteAccount: 'Delete your account',
      },
      form: {
        emailHint: 'If you have an account, use the email you log in with.',
        name: 'Name',
        email: 'Email',
        message: 'Your message',
        submit: 'Send message',
        required: 'Please fill in this field.',
        emailInvalid: 'Please enter a valid email.',
        tooMany: 'You have sent many in a short time. Please try again in an hour.',
        error: `Your message could not be sent. Try again shortly, or write to ${SUPPORT_EMAIL}.`,
        sentTitle: 'Thank you for your message',
        sentText: 'We will reply to {email} within 2 working days.',
      },
    },
    legal: {
      back: 'Back to the front page',
      highlights: {
        privacy: [
          'GDPR compliant',
          'Data stored in the EU',
          'Ad cookies only with your consent',
          'Have everything deleted',
        ],
        terms: [
          'Your story is yours',
          'Voice only with consent',
          'Stop whenever you like',
          'Danish law applies',
        ],
      },
      question: 'Any questions? We are happy to help.',
      write: 'Write to us',
    },
    notFound: {
      title: 'Page not found – Storvify',
      eyebrow: 'Error 404',
      heading: 'A chapter is missing here',
      lead: 'The page you are looking for does not exist. Perhaps the link is old, or a typo has crept in.',
      home: 'Go to the front page',
      gift: 'See the gift card',
    },
  },
} satisfies Record<Locale, unknown>;
