import {
  escape,
  FONT,
  mailBookCard,
  mailButton,
  mailDocument,
  mailFooter,
  mailHeader,
  PAYER_REQUEST_DAYS,
  PLUM,
  type Locale,
} from '@storvify/shared';
import da from './i18n/da.json';
import en from './i18n/en.json';

const MESSAGES: Record<Locale, typeof da> = { da, en };

/** Mailen til den voksne, på bogens sprog og i samme ramme som de andre mails. */
export function payerMail(
  locale: Locale,
  { from, title, url, member }: { from: string | null; title: string; url: string; member: boolean },
): { subject: string; body: string; html: string } {
  const messages = MESSAGES[locale];
  const fromLine = from ?? messages['payer.someone'];
  const kind = member ? 'Member' : 'New';
  // Funktioner som erstatning, så et $ i et navn eller en titel ikke tolkes.
  const fill = (key: keyof typeof da) =>
    messages[key]
      .replaceAll('{days}', String(PAYER_REQUEST_DAYS))
      .replaceAll('{url}', () => url)
      .replaceAll('{from}', () => fromLine)
      .replaceAll('{title}', () => title);
  const t = (key: keyof typeof da) => escape(fill(key));
  const subject = fill('payer.subject');

  const html = mailDocument({
    locale,
    title: escape(subject),
    rows: `${mailHeader({ kicker: t('payer.kicker'), title: t('payer.title'), lead: t('payer.lead') })}
  <tr><td class="sv-px" align="center" style="padding:32px 40px 0">
    ${mailBookCard(title)}
  </td></tr>
  <tr><td class="sv-px" align="center" style="padding:28px 32px 0">${mailButton(url, t(`payer.button${kind}`))}</td></tr>
  <tr><td class="sv-px" align="center" style="padding:16px 40px 32px;font:14px/1.5 ${FONT};color:${PLUM}">${t('payer.note')}</td></tr>
  ${mailFooter(locale, t('payer.footer'))}`,
  });

  return { subject, body: fill(`payer.text${kind}`), html };
}
