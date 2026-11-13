import type { Locale } from '@storvify/shared';
import { ENV } from 'varlock/env';

export const siteUrl: Record<Locale, string> = {
  da: ENV.WEB_URL_DA,
  en: ENV.WEB_URL_EN,
};

// Gavesidens adresse pr. sprog. Mappenavnene under app/[locale] skal hedde det samme.
export const giftSlug: Record<Locale, string> = { da: 'gave', en: 'gift' };

// Prisen på et gavebevis, som den står på siden og i produktdata til delinger
// og ønskelister. Den rigtige pris er Stripes (STRIPE_PRICE_ID); ændres den
// dér, skal den også ændres her.
export const giftPrice = { amount: 249, currency: 'DKK' } as const;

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
    },
    hero: {
      eyebrow: 'Livshistorier, fortalt med din egen stemme',
      headingStart: 'Enhver historie fortjener',
      headingEnd: 'at',
      headingHighlight: 'leve videre.',
      lead: 'Fortæl din historie i en naturlig samtale. Storvify stiller de rigtige spørgsmål, lytter og samler dine minder til en bog og lydbog, familien kan bevare.',
      cta: 'Begynd din historie',
      listen: 'Hør et eksempel',
      giftLink: 'Vil du give en bog til en, du holder af? Se gavebeviset',
      bookTitle: 'Det, jeg vil give videre',
    },
    how: {
      heading: 'Sådan virker det',
      lead: 'Du behøver ikke skrive et eneste ord. Du fortæller, og vi gør resten.',
      // De tre små scener over trinene: et spørgsmål, svaret som kapitel, og dem der lytter.
      scene: {
        question: 'Hvordan mødte du Erik?',
        chapter: 'Kapitel 3',
        chapterTitle: 'Da jeg mødte Erik',
        excerpt: 'Det var til høstfesten i 1962. Han kunne ikke danse, men han blev ved med at spørge.',
        listen: 'Hør kapitlet',
        listeners: ['S', 'A', 'M'],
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
      eyebrow: 'Til familien',
      heading: 'Fortalt én gang. Hørt hele livet.',
      lead: 'Bogen bliver også en lydbog med den stemme, der fortalte den. Så kan historien høres igen og igen, også ved sengetid.',
    },
    gift: {
      eyebrow: 'Til dig selv eller som gave',
      heading: 'Giv mor, far eller bedste chancen for at fortælle',
      lead: 'Begynd din egen historie, eller køb et gavebevis og giv det videre. Den, der får gaven, fortæller i sit eget tempo.',
      badge: 'Personlig bog',
      from: 'Fra',
      price: `${giftPrice.amount},-`,
      priceNote: 'For en personlig bog om et liv.',
      buyGift: 'Giv som gave',
    },
    listen: {
      eyebrow: 'Med din egen stemme',
      heading: 'Bogen kan læses op af dig',
      lead: 'Hvis du siger ja, lærer Storvify din stemme at kende, så lydbogen bliver læst op af dig. Børnebørnene kan høre historien, som du ville fortælle den.',
      consent: 'Din stemme bruges kun med dit samtykke, og du kan trække det tilbage.',
      chapter: 'Kapitel 3 · [Kapitlets titel]',
      narrator: 'Læst op af [fortællerens navn]',
      elapsed: '1:12',
      length: '[længde]',
    },
    app: {
      eyebrow: 'Appen',
      heading: 'Fortæl, hvor du er',
      lead: 'Hent Storvify på telefonen, og tal, når minderne dukker op. I lænestolen, på gåturen eller ved køkkenbordet.',
      phoneLabel: 'Skærmbillede af Storvify-appen, mens et kapitel bliver læst op',
      // Lydbogsafspilleren i telefonen. Bogen og kapitlet er de samme som i "Sådan virker det".
      player: {
        playingFrom: 'Afspiller fra',
        listen: 'Lyt',
        text: 'Tekst',
        chapterTitle: 'Da jeg mødte Erik',
        chapterMeta: 'Kapitel 3 af 12 · Læst op med din stemme',
        showText: 'Vis hele teksten',
        lines: ['Det var til høstfesten i 1962.', 'Han kunne ikke danse, men han blev ved med at spørge.'],
      },
      appStore: 'Hent i App Store',
      googlePlay: 'Hent på Google Play',
    },
    trust: {
      eyebrow: 'Tryghed',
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
        { title: 'Godkend før tryk', body: 'Du læser og retter kapitlerne, før bogen er færdig.' },
        {
          title: 'Bruges ikke til andet',
          body: 'Din stemme og dine fortællinger bliver ikke brugt til videreudvikling.',
        },
        { title: 'Data ligger i EU', body: 'Optagelser og tekst opbevares i EU.' },
        { title: 'Dansk ejet', body: 'Storvify er en dansk virksomhed.' },
      ],
    },
    faq: {
      eyebrow: 'Spørgsmål',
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
      eyebrow: 'Gavebevis',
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
        eyebrow: 'Sådan foregår det',
        heading: 'Fra gave til bog i tre trin',
        steps: [
          {
            title: 'Du køber gavebeviset',
            body: 'Du betaler og får gavebeviset med det samme. Vi kan sende det på mail til modtageren på en dag, du vælger, eller du kan printe det som PDF og give det i hånden.',
          },
          {
            title: 'De fortæller i deres eget tempo',
            body: 'Med koden kommer de i gang på telefon, tablet eller computer. Storvify stiller spørgsmålene, og de svarer med stemmen.',
          },
          {
            title: 'Bogen er klar til familien',
            body: 'Fortællingerne bliver til kapitler i deres egne ord. Bogen kan også læses op med deres egen stemme.',
          },
        ],
      },
      easy: {
        eyebrow: 'Til den, der skal fortælle',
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
        eyebrow: 'Det får de',
        heading: 'En bog og en lydbog om et liv',
        items: [
          'En bog om deres liv, skrevet i deres egne ord',
          'En lydbog, der kan læses op med deres egen stemme',
          'Optagelser og tekst, der opbevares i EU',
        ],
        priceNote: `Gavebeviset koster ${giftPrice.amount} kr. og gælder til én bog med lydbog.`,
        delivery:
          'Du vælger mail eller print. På mail sender vi gavebeviset til modtageren på den dag og det klokkeslæt, du vælger, op til et år frem. Til print får du en PDF med en QR-kode og en kode.',
      },
      faq: {
        eyebrow: 'Spørgsmål',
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
          { q: 'Hvor længe gælder gavebeviset?', a: 'Det gælder i 3 år fra den dag, du køber det.' },
          { q: 'Hvad hvis gaven ikke bliver brugt?', a: '[Fortrydelse og refusion afklares.]' },
          {
            q: 'Kan jeg selv se eller høre bogen bagefter?',
            a: 'Ikke automatisk. Bogen tilhører den, der fortæller, og de bestemmer selv, hvem de vil dele den med. Du får en mail, når gaven er indløst.',
          },
        ],
      },
      finalHeading: 'Giv dem chancen for at fortælle',
    },
    footer: {
      heading: 'Din historie venter på at blive fortalt',
      copyright: '© 2026 Storvify. Alle rettigheder forbeholdes.',
      label: 'Sidefod',
      socialLabel: 'Storvify på sociale medier',
      privacy: 'Privatliv',
      terms: 'Vilkår',
      contact: 'Kontakt',
      otherLanguage: 'English',
    },
    legal: {
      back: 'Til forsiden',
      highlights: {
        privacy: [
          'Efter GDPR',
          'Data opbevares i EU',
          'Ingen sporing eller annoncer',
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
    },
    hero: {
      eyebrow: 'Life stories, told in your own voice',
      headingStart: 'Every story deserves',
      headingEnd: 'to',
      headingHighlight: 'live on.',
      lead: 'Tell your story in a natural conversation. Storvify asks the right questions, listens and gathers your memories into a book and audiobook your family can keep.',
      cta: 'Start your story',
      listen: 'Hear an example',
      giftLink: 'Want to give a book to someone you love? See the gift card',
      bookTitle: 'What I want to pass on',
    },
    how: {
      heading: 'How it works',
      lead: "You don't have to write a single word. You talk, and we do the rest.",
      scene: {
        question: 'How did you meet Erik?',
        chapter: 'Chapter 3',
        chapterTitle: 'When I met Erik',
        excerpt: "It was at the harvest dance in 1962. He couldn't dance, but he kept asking.",
        listen: 'Hear the chapter',
        listeners: ['S', 'A', 'M'],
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
      eyebrow: 'For the family',
      heading: 'Told once. Heard for a lifetime.',
      lead: 'The book also becomes an audiobook in the voice that told it, so the story can be heard again and again, even at bedtime.',
    },
    gift: {
      eyebrow: 'For yourself or as a gift',
      heading: 'Give mum, dad or grandma the chance to tell their story',
      lead: 'Start your own story, or buy a gift card and pass it on. Whoever receives it tells their story at their own pace.',
      badge: 'Personal book',
      from: 'From',
      price: `${giftPrice.amount},-`,
      priceNote: 'For a personal book about a life.',
      buyGift: 'Give as a gift',
    },
    listen: {
      eyebrow: 'In your own voice',
      heading: 'The book can be read aloud by you',
      lead: 'If you say yes, Storvify learns your voice, so the audiobook is read by you. Your grandchildren can hear the story the way you would tell it.',
      consent: 'Your voice is only used with your consent, and you can withdraw it.',
      chapter: 'Chapter 3 · [Chapter title]',
      narrator: "Read by [narrator's name]",
      elapsed: '1:12',
      length: '[length]',
    },
    app: {
      eyebrow: 'The app',
      heading: 'Tell your story wherever you are',
      lead: 'Get Storvify on your phone and talk when the memories come back. In the armchair, on a walk or at the kitchen table.',
      phoneLabel: 'Screenshot of the Storvify app while a chapter is read aloud',
      player: {
        playingFrom: 'Playing from',
        listen: 'Listen',
        text: 'Text',
        chapterTitle: 'When I met Erik',
        chapterMeta: 'Chapter 3 of 12 · Read in your voice',
        showText: 'Show the full text',
        lines: ['It was at the harvest dance in 1962.', "He couldn't dance, but he kept asking."],
      },
      appStore: 'Download on the App Store',
      googlePlay: 'Get it on Google Play',
    },
    trust: {
      eyebrow: 'Trust',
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
          title: 'Approve before printing',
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
      eyebrow: 'Questions',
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
      eyebrow: 'Gift card',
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
        eyebrow: 'How it works',
        heading: 'From gift to book in three steps',
        steps: [
          {
            title: 'You buy the gift card',
            body: 'You pay and get the gift card right away. We can email it to the recipient on a day you choose, or you can print it as a PDF and hand it over yourself.',
          },
          {
            title: 'They tell their story at their own pace',
            body: 'With the code they get started on a phone, tablet or computer. Storvify asks the questions, and they answer by voice.',
          },
          {
            title: 'The book is ready for the family',
            body: 'Their stories become chapters in their own words. The book can also be read aloud in their own voice.',
          },
        ],
      },
      easy: {
        eyebrow: 'For the one telling the story',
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
        eyebrow: 'What they get',
        heading: 'A book and an audiobook about a life',
        items: [
          'A book about their life, written in their own words',
          'An audiobook that can be read aloud in their own voice',
          'Recordings and text stored in the EU',
        ],
        priceNote: `The gift card costs DKK ${giftPrice.amount} and covers one book with an audiobook.`,
        delivery:
          'You choose email or print. By email, we send the gift card to the recipient on the day and time you choose, up to a year ahead. For print, you get a PDF with a QR code and a code.',
      },
      faq: {
        eyebrow: 'Questions',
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
          { q: 'How long is the gift card valid?', a: 'It is valid for 3 years from the day you buy it.' },
          { q: 'What if the gift is never used?', a: '[Cancellation and refunds to be decided.]' },
          {
            q: 'Can I see or hear the book afterwards?',
            a: 'Not automatically. The book belongs to the person telling it, and they decide who to share it with. You get an email when the gift is redeemed.',
          },
        ],
      },
      finalHeading: 'Give them the chance to tell their story',
    },
    footer: {
      heading: 'Your story is waiting to be told',
      copyright: '© 2026 Storvify. All rights reserved.',
      label: 'Footer',
      socialLabel: 'Storvify on social media',
      privacy: 'Privacy',
      terms: 'Terms',
      contact: 'Contact',
      otherLanguage: 'Dansk',
    },
    legal: {
      back: 'Back to the front page',
      highlights: {
        privacy: [
          'GDPR compliant',
          'Data stored in the EU',
          'No tracking or ads',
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
