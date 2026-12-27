import { ACCOUNT_REOPEN_DAYS } from './account';
import type { Locale } from './locale';

// Minimumsteksten til privatliv og vilkår. Vises i modalen på login og opret
// konto i appen og på landingens egne sider (legalSlugs). Den fulde version
// (DPA-oversigt, stemmesamtykke, sletning og eksport) hører til GDPR-issuet #23.
// Ret "updated", når teksten ændres.

export type LegalDoc = 'privacy' | 'terms';

// Siderne på landingen pr. sprog: storvify.dk/privatliv, storvify.com/privacy.
// Appen linker hertil, så stierne står kun her.
export const legalSlugs: Record<Locale, Record<LegalDoc, string>> = {
  da: { privacy: 'privatliv', terms: 'vilkaar' },
  en: { privacy: 'privacy', terms: 'terms' },
};

// id gør, at et afsnit kan åbnes direkte, fx fortrydelsesretten fra fluebenet
// ved købet.
type Section = { id?: LegalSection; heading: string; body: string[] };
export type LegalSection = 'withdrawal';
type Document = { title: string; updated: string; sections: Section[] };

export const CONTROLLER = 'Arzonic ApS, CVR 45630102';
export const CONTACT_EMAIL = 'mail@storvify.com';
/**
 * Afsender og reply-to på vores mails. Svaret finder tråden via In-Reply-To/
 * References, og ellers kundens seneste åbne tråd (InboundMailService). Står her
 * og ikke i support.ts, som selv henter herfra gennem mail-layout.ts; ellers er
 * adressen tom, når vilkårene bygges.
 */
export const SUPPORT_EMAIL = 'support@storvify.com';

/**
 * Yngste alder for at bruge Storvify: den danske grænse for selv at give
 * samtykke (databeskyttelsesloven § 6). Sat 22. dec. 2026, ikke juridisk
 * tjekket. Står her og ikke i profile.ts af samme grund som SUPPORT_EMAIL.
 */
export const MIN_AGE = 15;

/**
 * Alderen for at betale i iPhone-appen. Apple kræver en spærring for forældre
 * ved hvert køb uden om Apple for yngre, men kun hvis de får det tilbudt.
 */
export const APP_PURCHASE_AGE = 18;

/**
 * Så længe gemmer vi beskeder til os uden en konto, regnet fra den seneste
 * besked i tråden. Retention-jobbet sletter dem. Står her og ikke i support.ts
 * af samme grund som SUPPORT_EMAIL.
 */
export const SUPPORT_THREAD_KEEP_MONTHS = 12;

export const legal: Record<Locale, Record<LegalDoc, Document>> = {
  da: {
    privacy: {
      title: 'Privatliv',
      updated: 'Senest opdateret 27. december 2026',
      sections: [
        {
          heading: 'Hvem står bag',
          body: [
            `Storvify drives af ${CONTROLLER}, som er dataansvarlig for dine oplysninger. Du kan altid skrive til os på ${CONTACT_EMAIL}.`,
          ],
        },
        {
          heading: 'Hvad vi gemmer',
          body: [
            'Din mail og en krypteret udgave af din adgangskode. Logger du ind med Google eller Apple, får vi din mail og dit navn derfra.',
            'Dit sprogvalg og de historier, du fortæller og skriver i Storvify.',
            'En kort prøve af din stemme, hvis du har sagt ja til, at bogen læses op med den.',
            'Dine køb: hvad du har købt, beløbet, tidspunktet og typen af betaling, fx MobilePay eller kort. Dit kortnummer går direkte til Stripe, og vi ser det aldrig.',
            'Det, du skriver til os, når du kontakter os: dit navn, din mail, din besked og eventuelle filer, du sender med.',
          ],
        },
        {
          heading: 'Hvorfor',
          body: [
            'For at give dig en konto, logge dig ind, gemme dine historier og lave dine bøger. Vi sender kun mails, der handler om din konto, medmindre du selv siger ja til mere.',
            'Skriver du til os, bruger vi dine oplysninger til at svare dig og hjælpe dig. Det sker ud fra vores legitime interesse i at besvare henvendelser.',
          ],
        },
        {
          heading: 'Dine samtykker',
          body: [
            'Nogle ting gør vi kun, fordi du har sagt ja. Hvert samtykke er et flueben for sig, og vi gemmer, hvornår du sagde ja, og til hvilken tekst.',
            'Din fortælling: Det, du fortæller, rummer ofte personlige oplysninger, fx om helbred eller tro. Vi optager det, skriver det ned og bruger det til din bog, fordi du har givet samtykke til det, da du startede. Samtykket er påkrævet, for uden det kan bogen ikke skrives. Du trækker det tilbage ved at slette din konto. Dine svar og de bøger, du ikke giver videre, bliver skjult med det samme og slettet, når fristen for at fortryde er gået.',
            'Din stemme: Vil du have bogen læst op med din egen stemme, beder vi om et ekstra samtykke. Vi gemmer en kort prøve af din stemme og laver en kopi af den, som kun findes, mens oplæsningen bliver lavet. Det er frivilligt. Slår du det fra under indstillinger, sletter vi prøven med det samme.',
            'Hjælp os med at gøre Storvify bedre: Frivilligt. Hvad det dækker, står under Cookies, og du kan ændre det under indstillinger.',
          ],
        },
        {
          heading: 'Hvem vi deler med',
          body: [
            'Vi bruger leverandører til drift og login (Supabase), mail (Brevo), betaling (Stripe) og til at skrive og læse bøger op (Anthropic og ElevenLabs). De må kun bruge dine oplysninger til at hjælpe os. Nogle af dem kan behandle data uden for EU, og det sker kun med de garantier, loven kræver.',
            'Køber du en bog i vores app til iPhone eller Android, skal vi melde salget til Apple eller Google. De får beløbet, momsen, tidspunktet og den kvittering, din telefon fik fra dem ved købet, og besked, hvis du får pengene tilbage. Apple får også besked, hvis du går i gang med et køb uden at betale. Vi sender aldrig dit navn, din mail eller noget fra din bog.',
            'Vi sælger aldrig dine oplysninger.',
          ],
        },
        {
          heading: 'Cookies',
          body: [
            'Dit login gemmes i din browser, så du forbliver logget ind. I appen bruger vi ingen cookies til annoncer.',
            'På vores hjemmeside spørger vi, om vi må bruge cookies fra Meta til markedsføring. Siger du ja, bruger vi Meta Pixel og Metas Conversions API til at måle, om vores annoncer på Facebook og Instagram virker: hvilke sider du ser, og om du går videre til at købe en gave eller starte en bog. Meta får din IP-adresse, din browser og Metas egne cookie-id\'er, aldrig din mail, dit navn eller det, du fortæller. Kommer du fra et af vores opslag, husker vi opslaget i en cookie i 30 dage, og opretter du en konto, gemmer vi på kontoen, hvilket opslag du kom fra, så vi kan se, hvilke opslag der fører til et køb. Det får Meta ikke. Det sker ud fra dit samtykke, og du kan altid ændre det under Cookies nederst på hjemmesiden. Siger du nej, hentes intet fra Meta, og vi gemmer kun dit valg. Valget huskes i din browser i et halvt år. Siger du ja, eller trækker du et ja tilbage, noterer vi det i en log med et tilfældigt id, tidspunktet, hjemmesidens domæne og hvilken udgave af teksten du så, så vi kan dokumentere samtykket. Loggen har hverken din IP-adresse, dit navn eller din konto.',
            'På vores hjemmeside tæller vi besøgende uden cookies, og intet gemmes i din browser. Vi ser kun, hvilke sider der bliver vist, og hvor besøget kom fra. Det gør vi med PostHog i EU, som laver din IP-adresse og browser om til et id, der skifter hver dag, så vi ikke kan genkende dig. Det sker ud fra vores legitime interesse i at vide, hvor mange der besøger siden.',
            'Siger du ja til at hjælpe os med at gøre Storvify bedre, gemmer vi et id i din browser, så vi kan se, hvordan appen bruges, fx hvor folk stopper op. Det gør vi med PostHog, og data ligger i EU. Vi ser aldrig det, du fortæller: dine svar, din stemme og din bog måles ikke. Du kan altid sige nej under indstillinger.',
          ],
        },
        {
          heading: 'Hvor længe',
          body: [
            `Så længe du har en konto. Du kan selv slette den under Indstillinger. Så lukkes den med det samme, og du har ${ACCOUNT_REOPEN_DAYS} dage til at fortryde. Derefter sletter vi din profil, de bøger, du ikke giver videre, svar og optagelser, din stemme og familiens adgang til dem.`,
            'Kan din familie læse en færdig bog, kan du vælge at give den videre til en af dem, når du sletter din konto. Så gemmer vi bogen og oplæsningen, også det personlige i den, hos den nye ejer, hvis personen siger ja, før din konto slettes. Du kan også under Del bog vælge, hvem der skal overtage bogen, hvis du dør. Så gives den videre på samme måde, når vi har set dokumentation for dødsfaldet. Den nye ejer kan dele og slette bogen, men ikke ændre den. Dine svar, optagelser og din stemmeprøve slettes altid. Er bogen givet videre, kan du skrive til support@storvify.com og få den slettet.',
            'Dine køb gemmer vi uden dit navn, din mail og bogens titel, fordi loven kræver, at vi gemmer vores regnskab i mindst 5 år. Stripe gemmer også selv oplysninger om betalingen.',
            'Har du købt en gave, gælder den stadig, når din konto er slettet. Derfor gemmer vi gavebeviset med modtagerens navn og mail, det navn, du skrev som afsender, og din hilsen.',
            `Beskeder til os, der er knyttet til din konto, sletter vi sammen med den. Andre beskeder, fx fra kontaktformularen på hjemmesiden, sletter vi ${SUPPORT_THREAD_KEEP_MONTHS} måneder efter den seneste besked i samtalen.`,
            'Vores sikkerhedskopier bliver slettet løbende. Der kan gå op til 30 dage, før det, vi har slettet, også er væk dér.',
            'Har du sagt ja til at hjælpe os med at gøre Storvify bedre, slettes målingerne af, hvordan du har brugt appen, senest efter 1 år.',
          ],
        },
        {
          heading: 'Dine rettigheder',
          body: [
            `Du kan få indsigt i, rette, slette og få udleveret dine oplysninger. Skriv til ${CONTACT_EMAIL}. Er du utilfreds, kan du klage til Datatilsynet.`,
          ],
        },
      ],
    },
    terms: {
      title: 'Vilkår',
      updated: 'Senest opdateret 27. december 2026',
      sections: [
        {
          heading: 'Om Storvify',
          body: [
            `Storvify hjælper dig med at fortælle og gemme din families historier som bøger. Tjenesten drives af ${CONTROLLER}.`,
          ],
        },
        {
          heading: 'Din konto',
          body: [
            `Du skal være mindst ${MIN_AGE} år. Hold din adgangskode for dig selv. Du er ansvarlig for det, der sker på din konto.`,
          ],
        },
        {
          heading: 'Dit indhold',
          body: [
            'Dine historier, billeder og optagelser er dine. Du giver os lov til at bruge dem til at lave og vise dine bøger, og ikke til andet.',
            'Du må kun bruge din egen stemme og kun dele indhold, du har ret til.',
            'Giver du en bog videre, når du sletter din konto, bestemmer den nye ejer over den. Du kan fortryde, så længe du kan genåbne kontoen. Derefter kan du skrive til os og få bogen slettet. Den nye ejer må dele bogen med familien, men ikke offentliggøre bogen eller oplæsningen af den. Det samme gælder, når en bog gives videre efter et dødsfald.',
          ],
        },
        {
          heading: 'AI',
          body: [
            'Storvify bruger AI til at skrive og læse op. Den kan tage fejl, så læs gerne bogen igennem, før du deler den.',
          ],
        },
        {
          heading: 'Betaling',
          body: [
            'Priser og betingelser står tydeligt, før du betaler. Din fortrydelsesret står i afsnittet nedenfor.',
          ],
        },
        {
          id: 'withdrawal',
          heading: 'Fortrydelsesret',
          body: [
            'Du har 14 dages fortrydelsesret fra den dag, du køber en bog. Fortryder du, betaler vi hele beløbet tilbage senest 14 dage efter, at vi har fået din besked, på samme måde, som du betalte.',
            'Bogen er digitalt indhold, som vi laver til dig. Beder du os gå i gang med det samme, og bekræfter du ved købet, at du så ikke kan fortryde, bortfalder fortrydelsesretten, når vi går i gang med bogen. Du får en bekræftelse på mail.',
            `Vil du fortryde, så skriv til ${SUPPORT_EMAIL} inden fristen med dit navn og ordrenummer. Du kan også bruge standardfortrydelsesformularen fra Forbrugerombudsmanden, men det er ikke et krav.`,
          ],
        },
        {
          heading: 'Ophør',
          body: [
            'Du kan til enhver tid stoppe og bede os slette din konto. Vi kan lukke en konto, der bruges i strid med vilkårene.',
          ],
        },
        {
          heading: 'Ændringer og lov',
          body: [
            'Ændrer vi vilkårene væsentligt, giver vi dig besked først. Dansk ret gælder.',
          ],
        },
      ],
    },
  },
  en: {
    privacy: {
      title: 'Privacy',
      updated: 'Last updated 27 December 2026',
      sections: [
        {
          heading: 'Who we are',
          body: [
            `Storvify is run by ${CONTROLLER}, Denmark, the data controller for your information. You can always write to us at ${CONTACT_EMAIL}.`,
          ],
        },
        {
          heading: 'What we store',
          body: [
            'Your email and an encrypted version of your password. If you sign in with Google or Apple, we get your email and name from them.',
            'Your language choice and the stories you tell and write in Storvify.',
            'A short sample of your voice, if you have agreed to have the book read aloud with it.',
            'Your purchases: what you bought, the amount, the time and the type of payment, such as MobilePay or card. Your card number goes straight to Stripe, and we never see it.',
            'What you send us when you contact us: your name, your email, your message and any files you attach.',
          ],
        },
        {
          heading: 'Why',
          body: [
            'To give you an account, sign you in, keep your stories and make your books. We only send emails about your account unless you agree to more.',
            'If you write to us, we use your information to reply and help you. We do this based on our legitimate interest in answering enquiries.',
          ],
        },
        {
          heading: 'Your consents',
          body: [
            'Some things we only do because you said yes. Each consent is its own checkbox, and we store when you said yes and to which text.',
            'Your story: What you tell often includes personal information, such as health or faith. We record it, transcribe it and use it for your book because you consented to this when you started. This consent is required, because the book cannot be written without it. You withdraw it by deleting your account. Your answers and the books you do not pass on are hidden right away and deleted when the time to change your mind has passed.',
            'Your voice: If you want the book read aloud in your own voice, we ask for a separate consent. We store a short sample of your voice and make a copy of it that only exists while the reading is being made. It is optional. If you turn it off in settings, we delete the sample right away.',
            'Help us make Storvify better: Optional. What it covers is described under Cookies, and you can change it in settings.',
          ],
        },
        {
          heading: 'Who we share with',
          body: [
            'We use providers for hosting and sign-in (Supabase), email (Brevo), payments (Stripe) and for writing and reading books aloud (Anthropic and ElevenLabs). They may only use your information to help us. Some of them may process data outside the EU, and only with the safeguards the law requires.',
            'If you buy a book in our app for iPhone or Android, we have to report the sale to Apple or Google. They get the amount, the VAT, the time and the receipt your phone got from them at the purchase, and they are told if you get your money back. Apple is also told if you start a purchase without paying. We never send your name, your email or anything from your book.',
            'We never sell your information.',
          ],
        },
        {
          heading: 'Cookies',
          body: [
            'Your sign-in is stored in your browser so you stay signed in. In the app we use no cookies for ads.',
            'On our website we ask whether we may use cookies from Meta for marketing. If you say yes, we use Meta Pixel and Meta\'s Conversions API to measure whether our ads on Facebook and Instagram work: which pages you view, and whether you go on to buy a gift or start a book. Meta gets your IP address, your browser and Meta\'s own cookie ids, never your email, your name or what you tell us. If you come from one of our posts, we remember the post in a cookie for 30 days, and if you create an account, we store on the account which post you came from, so we can see which posts lead to a purchase. Meta does not get this. This is based on your consent, and you can change it anytime under Cookies at the bottom of the website. If you say no, nothing is loaded from Meta, and we only store your choice. Your choice is remembered in your browser for six months. If you say yes, or take back a yes, we record it in a log with a random id, the time, the website’s domain and which version of the text you saw, so we can document your consent. The log has neither your IP address, your name nor your account.',
            'On our website we count visitors without cookies, and nothing is stored in your browser. We only see which pages are viewed and where the visit came from. We use PostHog in the EU for this, which turns your IP address and browser into an id that changes every day, so we cannot recognize you. We do this based on our legitimate interest in knowing how many people visit the site.',
            'If you agree to help us make Storvify better, we store an id in your browser so we can see how the app is used, like where people pause. We use PostHog for this, and the data stays in the EU. We never see what you tell us: your answers, your voice and your book are not measured. You can say no anytime in settings.',
          ],
        },
        {
          heading: 'How long',
          body: [
            `For as long as you have an account. You can delete it yourself in Settings. It then closes right away, and you have ${ACCOUNT_REOPEN_DAYS} days to change your mind. After that we delete your profile, the books you do not pass on, answers and recordings, your voice and your family’s access to them.`,
            'If your family can read a finished book, you can choose to pass it on to one of them when you delete your account. We then keep the book and its audiobook, including the personal parts, with the new owner if they say yes before your account is deleted. Under Share book you can also choose who takes over the book if you die. It is then passed on the same way once we have seen proof of the death. The new owner can share and delete the book, but not change it. Your answers, recordings and voice sample are always deleted. Once a book has been passed on, you can write to support@storvify.com to have it deleted.',
            'We keep your purchases without your name, your email or the book’s title, because the law requires us to keep our accounting records for at least 5 years. Stripe also keeps its own record of the payment.',
            'If you bought a gift, it is still valid after your account is deleted. That is why we keep the gift card with the recipient’s name and email, the sender name you wrote and your message.',
            `We delete messages to us that are linked to your account together with the account. We delete other messages, such as those from the contact form on our website, ${SUPPORT_THREAD_KEEP_MONTHS} months after the latest message in the conversation.`,
            'Our backups are deleted on a rolling basis. It can take up to 30 days before what we have deleted is gone from them too.',
            'If you agreed to help us make Storvify better, the data about how you used the app is deleted within 1 year.',
          ],
        },
        {
          heading: 'Your rights',
          body: [
            `You can access, correct, delete and export your information. Write to ${CONTACT_EMAIL}. If you are unhappy, you can complain to the Danish Data Protection Agency (Datatilsynet).`,
          ],
        },
      ],
    },
    terms: {
      title: 'Terms',
      updated: 'Last updated 27 December 2026',
      sections: [
        {
          heading: 'About Storvify',
          body: [
            `Storvify helps you tell and keep your family's stories as books. The service is run by ${CONTROLLER}, Denmark.`,
          ],
        },
        {
          heading: 'Your account',
          body: [
            `You must be at least ${MIN_AGE}. Keep your password to yourself. You are responsible for what happens on your account.`,
          ],
        },
        {
          heading: 'Your content',
          body: [
            'Your stories, photos and recordings are yours. You let us use them to make and show your books, and for nothing else.',
            'Only use your own voice and only share content you have the right to.',
            'If you pass a book on when you delete your account, the new owner decides over it. You can change your mind for as long as you can reopen the account. After that you can write to us and have the book deleted. The new owner may share the book with the family, but may not publish the book or its audiobook. The same applies when a book is passed on after a death.',
          ],
        },
        {
          heading: 'AI',
          body: [
            'Storvify uses AI to write and read aloud. It can make mistakes, so read your book through before you share it.',
          ],
        },
        {
          heading: 'Payment',
          body: [
            'Prices and conditions are shown clearly before you pay. Your right of withdrawal is described in the section below.',
          ],
        },
        {
          id: 'withdrawal',
          heading: 'Right of withdrawal',
          body: [
            'You have a 14-day right of withdrawal from the day you buy a book. If you withdraw, we refund the full amount no later than 14 days after we receive your message, using the same payment method you used.',
            'The book is digital content that we make for you. If you ask us to start right away and confirm at checkout that you then cannot withdraw, the right of withdrawal ends when we start on the book. You get a confirmation by email.',
            `To withdraw, write to ${SUPPORT_EMAIL} before the deadline with your name and order number. You can also use the standard withdrawal form from the Danish Consumer Ombudsman, but you do not have to.`,
          ],
        },
        {
          heading: 'Ending',
          body: [
            'You can stop at any time and ask us to delete your account. We may close an account used against these terms.',
          ],
        },
        {
          heading: 'Changes and law',
          body: [
            'If we change these terms in a significant way, we tell you first. Danish law applies.',
          ],
        },
      ],
    },
  },
};

// Samtykke 1, fortællingen (docs/DOMAIN.md, "Samtykke"). Fluebenet på
// velkomsten er kort; den fulde tekst med leverandørerne står her og åbnes i
// modalen. Ret STORY_CONSENT_VERSION (profile.ts), når teksten ændres.
export const storyConsent: Record<Locale, Document> = {
  da: {
    title: 'Samtykke til din fortælling',
    updated: 'Senest opdateret 27. december 2026',
    sections: [
      {
        heading: 'Hvad du siger ja til',
        body: [
          'Vi optager det, du fortæller, skriver det ned og bruger det til at skrive din bog. Det gælder også personlige oplysninger, fx om helbred, tro eller familie, som en livshistorie næsten altid rummer.',
          'Din stemme er et andet samtykke, som vi spørger om senere.',
        ],
      },
      {
        heading: 'Hvem der hjælper os',
        body: [
          'ElevenLabs skriver det, du fortæller, ned, og Anthropic hjælper med at skrive bogen. De arbejder på vores vegne og må kun bruge det til at hjælpe os med din bog.',
        ],
      },
      {
        heading: 'Hvorfor det er påkrævet',
        body: ['Uden det, du fortæller, kan vi ikke skrive bogen. Derfor kan du ikke bruge Storvify uden dette samtykke.'],
      },
      {
        heading: 'Sådan trækker du det tilbage',
        body: [
          'Du trækker samtykket tilbage ved at slette din konto. Så sletter vi dine svar, det, der er skrevet ned, og dine bøger. En færdig bog bliver kun gemt, hvis du selv vælger at give den videre.',
        ],
      },
    ],
  },
  en: {
    title: 'Consent to your story',
    updated: 'Last updated December 27, 2026',
    sections: [
      {
        heading: 'What you agree to',
        body: [
          'We record what you tell, transcribe it and use it to write your book. This includes personal information, such as health, faith or family, which a life story almost always contains.',
          'Your voice is a separate consent that we ask for later.',
        ],
      },
      {
        heading: 'Who helps us',
        body: [
          'ElevenLabs transcribes what you tell, and Anthropic helps write the book. They work on our behalf and may only use it to help us with your book.',
        ],
      },
      {
        heading: 'Why it is required',
        body: ["Without what you tell, we can't write the book. That's why you can't use Storvify without this consent."],
      },
      {
        heading: 'How to withdraw it',
        body: [
          'You withdraw your consent by deleting your account. We then delete your answers, the transcripts and your books. A finished book is only kept if you choose to pass it on.',
        ],
      },
    ],
  },
};
