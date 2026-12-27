import {
  escape,
  FONT,
  mailButton,
  mailDocument,
  mailFooter,
  mailHeader,
  MAIL_APP_URL,
  PLUM,
  SUPPORT_EMAIL,
  TIME_ZONE,
  type Locale,
} from '@storvify/shared';
import da from './i18n/da.json';
import en from './i18n/en.json';

const MESSAGES: Record<Locale, Record<string, string>> = { da, en };

/**
 * Mails om en lukket konto (docs/DOMAIN.md, "Sletning af konto"): `closed`,
 * når den lukkes, `reminder` før den slettes, og `family` til dem, der ikke
 * længere kan læse en færdig bog. `handover` spørger den, der er valgt til at
 * overtage en bog, og `unclaimed` siger til resten af familien, at ingen gør.
 * `narrator` siger til den nye ejer, at fortælleren har fået bogen slettet.
 */
export type AccountMail = 'closed' | 'reminder' | 'family' | 'handover' | 'unclaimed' | 'narrator';

export type AccountMailInput = {
  locale: Locale;
  deletedOn: Date;
  // Lukket af os efter et dødsfald: teksterne `death` bruges, hvor de findes.
  death?: boolean;
  // Den, der lukkede kontoen, og bøgerne, det gælder (kun til familien).
  name?: string | null;
  titles?: string[];
  // Kun til brugeren selv: bøger, der gives videre, og bøger, ingen vil overtage.
  given?: string[];
  unclaimed?: string[];
};

/** Emne, tekst og HTML i samme ramme som de andre mails (mail-layout.ts). */
export function accountMailContent(
  mail: AccountMail,
  { locale, deletedOn, death = false, name, titles = [], given = [], unclaimed = [] }: AccountMailInput,
): { subject: string; text: string; html: string } {
  const messages = MESSAGES[locale];
  const tag = locale === 'da' ? 'da-DK' : 'en-GB';
  const date = new Intl.DateTimeFormat(tag, { dateStyle: 'long', timeZone: TIME_ZONE }).format(deletedOn);
  const list = (books: string[]) => new Intl.ListFormat(tag).format(books.map((title) => `"${title}"`));
  const fill = (key: string, books = titles) =>
    ((death ? messages[`account.${mail}.death.${key}`] : undefined) ?? messages[`account.${mail}.${key}`] ?? '')
      .replaceAll('{date}', () => date)
      .replaceAll('{name}', () => name ?? messages['account.someone'] ?? '')
      .replaceAll('{titles}', () => list(books))
      .replaceAll('{url}', () => MAIL_APP_URL)
      .replaceAll('{support}', () => SUPPORT_EMAIL);
  const t = (key: string) => escape(fill(key));
  const lines = [
    ...(given.length > 0 ? [fill('given', given)] : []),
    ...(unclaimed.length > 0 ? [fill('unclaimed', unclaimed)] : []),
  ];

  // Familien og den nye ejer kan ikke gøre noget, så deres mail har ingen knap.
  const button =
    mail === 'family' || mail === 'unclaimed' || mail === 'narrator'
      ? ''
      : `<tr><td class="sv-px" align="center" style="padding:32px 32px 0">${mailButton(MAIL_APP_URL, t('button'))}</td></tr>`;
  const html = mailDocument({
    locale,
    title: t('subject'),
    rows: `${mailHeader({ kicker: t('kicker'), title: t('title'), lead: t('lead') })}
  ${button}
  <tr><td class="sv-px" align="center" style="padding:24px 40px 32px;font:15px/1.6 ${FONT};color:${PLUM}">${[...lines.map(escape), t('note')].join('<br><br>')}</td></tr>
  ${mailFooter(locale, t('footer'))}`,
  });

  return { subject: fill('subject'), text: [...lines, fill('text')].join('\n\n'), html };
}
