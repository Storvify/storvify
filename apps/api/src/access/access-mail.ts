import {
  escape,
  FONT,
  mailBookCard,
  mailButton,
  mailDocument,
  mailFooter,
  mailHeader,
  PLUM,
  type Locale,
} from '@storvify/shared';
import da from './i18n/da.json';
import en from './i18n/en.json';

const MESSAGES: Record<Locale, typeof da> = { da, en };

/**
 * Invitationen til at læse en bog, på bogens sprog, i samme ramme som de
 * andre mails (mail-layout.ts). Har mailen en konto, beder vi dem logge ind; ellers oprette en gratis.
 * Begge fører til /invite/{token}, hvor de siger ja.
 */
export function inviteMail(
  locale: Locale,
  { from, title, url, member }: { from: string | null; title: string; url: string; member: boolean },
): { subject: string; body: string; html: string } {
  const messages = MESSAGES[locale];
  const fromLine = from ?? messages['invite.someone'];
  const kind = member ? 'Member' : 'New';
  // Funktioner som erstatning, så et $ i et navn eller en titel ikke tolkes.
  const fill = (key: keyof typeof da) =>
    messages[key]
      .replaceAll('{from}', () => fromLine)
      .replaceAll('{fromLine}', () => fromLine)
      .replaceAll('{title}', () => title)
      .replaceAll('{url}', () => url);
  const t = (key: keyof typeof da) => escape(fill(key));
  const subject = fill(from ? 'invite.subject' : 'invite.subjectNoName');

  const html = mailDocument({
    locale,
    title: escape(subject),
    rows: `${mailHeader({ kicker: t('invite.kicker'), title: t('invite.title'), lead: t('invite.lead') })}
  <tr><td class="sv-px" align="center" style="padding:32px 40px 0">
    ${mailBookCard(title)}
  </td></tr>
  <tr><td class="sv-px" align="center" style="padding:28px 32px 0">${mailButton(url, t(`invite.button${kind}`))}</td></tr>
  <tr><td class="sv-px" align="center" style="padding:16px 40px 32px;font:14px/1.5 ${FONT};color:${PLUM}">${t(`invite.note${kind}`)}</td></tr>
  ${mailFooter(locale, t('invite.footer'))}`,
  });

  return { subject, body: fill(`invite.text${kind}`), html };
}
