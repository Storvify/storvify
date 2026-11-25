import type { Locale } from './locale';
import { SUPPORT_EMAIL } from './support';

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

export const legal: Record<Locale, Record<LegalDoc, Document>> = {
  da: {
    privacy: {
      title: 'Privatliv',
      updated: 'Senest opdateret 19. november 2026',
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
            'Optager du din stemme, beder vi om dit samtykke først og fortæller, hvordan stemmen bruges.',
          ],
        },
        {
          heading: 'Hvorfor',
          body: [
            'For at give dig en konto, logge dig ind, gemme dine historier og lave dine bøger. Vi sender kun mails, der handler om din konto, medmindre du selv siger ja til mere.',
          ],
        },
        {
          heading: 'Hvem vi deler med',
          body: [
            'Vi bruger leverandører til drift og login (Supabase), mail (Brevo), betaling (Stripe) og til at skrive og læse bøger op (Anthropic og ElevenLabs). De må kun bruge dine oplysninger til at hjælpe os. Nogle af dem kan behandle data uden for EU, og det sker kun med de garantier, loven kræver.',
            'Vi sælger aldrig dine oplysninger.',
          ],
        },
        {
          heading: 'Cookies',
          body: [
            'Vi bruger ingen cookies til annoncer. Dit login gemmes i din browser, så du forbliver logget ind.',
            'Siger du ja til at hjælpe os med at gøre Storvify bedre, gemmer vi et id i din browser, så vi kan se, hvordan appen bruges, fx hvor folk stopper op. Det gør vi med PostHog, og data ligger i EU. Vi ser aldrig det, du fortæller: dine svar, din stemme og din bog måles ikke. Du kan altid sige nej under indstillinger.',
          ],
        },
        {
          heading: 'Hvor længe',
          body: [
            'Så længe du har en konto. Beder du os slette den, sletter vi dine oplysninger, medmindre loven kræver, at vi gemmer noget, for eksempel regnskab.',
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
      updated: 'Senest opdateret 25. november 2026',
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
            'Du skal være mindst 13 år eller have en forælders tilladelse. Hold din adgangskode for dig selv. Du er ansvarlig for det, der sker på din konto.',
          ],
        },
        {
          heading: 'Dit indhold',
          body: [
            'Dine historier, billeder og optagelser er dine. Du giver os lov til at bruge dem til at lave og vise dine bøger, og ikke til andet.',
            'Du må kun bruge din egen stemme og kun dele indhold, du har ret til.',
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
      updated: 'Last updated 19 November 2026',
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
            'If you record your voice, we ask for your consent first and explain how the voice is used.',
          ],
        },
        {
          heading: 'Why',
          body: [
            'To give you an account, sign you in, keep your stories and make your books. We only send emails about your account unless you agree to more.',
          ],
        },
        {
          heading: 'Who we share with',
          body: [
            'We use providers for hosting and sign-in (Supabase), email (Brevo), payments (Stripe) and for writing and reading books aloud (Anthropic and ElevenLabs). They may only use your information to help us. Some of them may process data outside the EU, and only with the safeguards the law requires.',
            'We never sell your information.',
          ],
        },
        {
          heading: 'Cookies',
          body: [
            'We use no cookies for ads. Your sign-in is stored in your browser so you stay signed in.',
            'If you agree to help us make Storvify better, we store an id in your browser so we can see how the app is used, like where people pause. We use PostHog for this, and the data stays in the EU. We never see what you tell us: your answers, your voice and your book are not measured. You can say no anytime in settings.',
          ],
        },
        {
          heading: 'How long',
          body: [
            'For as long as you have an account. If you ask us to delete it, we delete your information unless the law requires us to keep something, such as accounting records.',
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
      updated: 'Last updated 25 November 2026',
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
            'You must be at least 13 or have a parent’s permission. Keep your password to yourself. You are responsible for what happens on your account.',
          ],
        },
        {
          heading: 'Your content',
          body: [
            'Your stories, photos and recordings are yours. You let us use them to make and show your books, and for nothing else.',
            'Only use your own voice and only share content you have the right to.',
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
