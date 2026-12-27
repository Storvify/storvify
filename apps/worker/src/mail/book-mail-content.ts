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

const MESSAGES: Record<Locale, Record<string, string>> = { da, en };

/**
 * Bogens mails: `sample`, når det første kapitel kan læses og høres,
 * `unlocked`, når en voksen har betalt for den, `written`, når
 * bogen er skrevet og klar til at blive læst igennem, `blocked`, når et afsnit
 * ikke kunne læses op og venter på brugeren, og `ready`, når den er læst op og
 * helt færdig.
 */
export type BookMail = 'sample' | 'unlocked' | 'written' | 'blocked' | 'ready';

/**
 * Emne, tekst og HTML til en bogmail, i samme ramme som de andre mails
 * (mail-layout.ts): overskrift, bogen som et kort og en knap til den.
 */
export function bookMailContent(
  mail: BookMail,
  { locale, name, title, url }: { locale: Locale; name: string | null; title: string; url: string },
): { subject: string; text: string; html: string } {
  const messages = MESSAGES[locale];
  const fill = (key: string) =>
    (messages[key] ?? '')
      .replaceAll('{title}', () => title)
      .replaceAll('{name}', () => name ?? '')
      .replaceAll('{url}', () => url);
  const t = (key: string) => escape(fill(key));

  const html = mailDocument({
    locale,
    title: t(`${mail}.subject`),
    rows: `${mailHeader({ kicker: t(`${mail}.kicker`), title: t(`${mail}.title`), lead: t(`${mail}.lead`) })}
  <tr><td class="sv-px" align="center" style="padding:32px 40px 0">
    ${mailBookCard(title)}
  </td></tr>
  <tr><td class="sv-px" align="center" style="padding:28px 32px 0">${mailButton(url, t(`${mail}.button`))}</td></tr>
  <tr><td class="sv-px" align="center" style="padding:16px 40px 32px;font:14px/1.5 ${FONT};color:${PLUM}">${t(`${mail}.note`)}</td></tr>
  ${mailFooter(locale, t('footer'))}`,
  });

  return { subject: fill(`${mail}.subject`), text: fill(`${mail}.text`), html };
}
