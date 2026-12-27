import {
  escape,
  FONT,
  mailButton,
  mailDocument,
  mailFooter,
  mailHeader,
  PLUM,
  type Locale,
} from '@storvify/shared';
import da from './i18n/da.json';
import en from './i18n/en.json';

// Mails om sager på kundens sprog, i samme ramme som de andre mails
// (mail-layout.ts) med en tekstudgave ved siden af.
const MESSAGES: Record<Locale, typeof da> = { da, en };

/** Bekræftelsen, kunden får, når en ny sag er oprettet. */
export function confirmationMail(
  locale: Locale,
  { name, number, url }: { name: string | null; number: number; url: string },
): { subject: string; body: string; html: string } {
  const messages = MESSAGES[locale];
  const greeting = name
    ? messages['confirmation.greeting'].replaceAll('{name}', () => name)
    : messages['confirmation.greetingNoName'];
  const fill = (key: keyof typeof da) =>
    messages[key]
      .replaceAll('{greeting}', () => greeting)
      .replaceAll('{number}', String(number))
      .replaceAll('{url}', url);
  const t = (key: keyof typeof da) => escape(fill(key));

  const html = mailDocument({
    locale,
    title: t('confirmation.subject'),
    rows: `${mailHeader({ kicker: t('confirmation.kicker'), title: t('confirmation.title'), lead: t('confirmation.lead') })}
  <tr><td class="sv-px" align="center" style="padding:32px 32px 0">${mailButton(url, t('confirmation.button'))}</td></tr>
  <tr><td class="sv-px" align="center" style="padding:16px 40px 32px;font:14px/1.5 ${FONT};color:${PLUM}">${t('confirmation.note')}</td></tr>
  ${mailFooter(locale, t('confirmation.footer'))}`,
  });
  return { subject: fill('confirmation.subject'), body: fill('confirmation.text'), html };
}

// Vores svar som HTML: linjeskift beholdes, og adresser bliver til links, som
// mailklienterne ellers selv gjorde i ren tekst. split med en gruppe lægger
// adresserne på de ulige pladser.
function replyBody(body: string): string {
  return body
    .split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)'])/)
    .map((part, i) =>
      i % 2
        ? `<a href="${escape(part)}" style="color:${PLUM};text-decoration:underline;word-break:break-word">${escape(part)}</a>`
        : escape(part).replace(/\r?\n/g, '<br>'),
    )
    .join('');
}

/**
 * Vores svar fra admin. Kan kunden se sagen i appen, beder mailen dem svare
 * der; ellers (supportCase er null) svarer de på mailen.
 */
export function replyMail(
  locale: Locale,
  { subject, body, supportCase }: { subject: string; body: string; supportCase: { number: number; url: string } | null },
): { subject: string; body: string; html: string } {
  const messages = MESSAGES[locale];
  const kicker = supportCase
    ? messages['reply.kicker'].replaceAll('{number}', String(supportCase.number))
    : messages['reply.kickerNoCase'];
  const button = supportCase
    ? `<tr><td class="sv-px" align="center" style="padding:28px 32px 0">${mailButton(supportCase.url, escape(messages['reply.button']))}</td></tr>`
    : '';

  const html = mailDocument({
    locale,
    title: escape(subject),
    rows: `${mailHeader({ kicker: escape(kicker), title: escape(messages['reply.title']) })}
  <tr><td class="sv-px" style="padding:32px 40px 0;font:16px/1.6 ${FONT};color:${PLUM};text-align:left">${replyBody(body)}</td></tr>
  ${button}
  <tr><td class="sv-px" align="center" style="padding:${supportCase ? 16 : 28}px 40px 32px;font:14px/1.5 ${FONT};color:${PLUM}">${escape(messages[supportCase ? 'reply.note' : 'reply.noteNoCase'])}</td></tr>
  ${mailFooter(locale, escape(messages['reply.mailFooter']))}`,
  });
  const footer = supportCase ? messages['reply.footer'].replaceAll('{url}', supportCase.url) : '';
  return { subject, body: body + footer, html };
}
