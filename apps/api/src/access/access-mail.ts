import type { Locale } from '@storvify/shared';
import da from './i18n/da.json';
import en from './i18n/en.json';

const MESSAGES: Record<Locale, typeof da> = { da, en };

/** Invitationen til at læse en bog, på bogens sprog. Ren tekst, som vores andre mails. */
export function inviteMail(
  locale: Locale,
  { from, title, url }: { from: string | null; title: string; url: string },
): { subject: string; body: string } {
  const messages = MESSAGES[locale];
  const fromLine = from ?? messages['invite.someone'];
  return {
    subject: from ? messages['invite.subject'].replaceAll('{from}', from) : messages['invite.subjectNoName'],
    body: messages['invite.text']
      .replaceAll('{fromLine}', fromLine)
      .replaceAll('{title}', title)
      .replaceAll('{url}', url),
  };
}
