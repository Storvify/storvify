import type { Locale } from '@storvify/shared';
import da from './i18n/da.json';
import en from './i18n/en.json';

// Mails om sager på kundens sprog. Ren tekst, ligesom resten af vores mails.
const MESSAGES: Record<Locale, typeof da> = { da, en };

/** Bekræftelsen, kunden får, når en ny sag er oprettet. */
export function confirmationMail(
  locale: Locale,
  { name, number, url }: { name: string | null; number: number; url: string },
): { subject: string; body: string } {
  const messages = MESSAGES[locale];
  const greeting = name ? messages['confirmation.greeting'].replaceAll('{name}', name) : messages['confirmation.greetingNoName'];
  const fill = (text: string) =>
    text.replaceAll('{greeting}', greeting).replaceAll('{number}', String(number)).replaceAll('{url}', url);
  return { subject: fill(messages['confirmation.subject']), body: fill(messages['confirmation.text']) };
}

/** Linjen under vores svar, der beder kunden svare via sagen. Kun i mailen. */
export function replyFooter(locale: Locale, url: string): string {
  return MESSAGES[locale]['reply.footer'].replaceAll('{url}', url);
}
