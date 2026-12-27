import { CONTROLLER } from './legal';
import type { Locale } from './locale';
import { socialLinks, type SocialId } from './socials';

// Den fælles ramme for alle mails til kunderne: lys top med logo, hvid boks og samme footer med sociale
// medier, hjælp og sælgeren. Kun tabeller og inline styles; mailklienter
// kender ikke appens tema.

// Appens creme (base-100 og base-200) og designets accentfarver.
export const PLUM = '#45062A';
export const CREME = '#FCF6EA';
export const SAND = '#F5ECDC';
export const KORAL = '#FF665E';
export const MINT = '#18D8B6';
// Dæmpet plum til småtekst. Ikke opacity, som Outlook ignorerer.
export const MUTED = '#8A6B79';
export const FONT = "'DM Sans', Arial, sans-serif";
export const DISPLAY = "'Nunito', Arial, sans-serif";

/**
 * Logoerne i mailen. Api'en serverer dem under /assets, fordi storvify.com og
 * my.storvify.com står bag Cloudflare Access. De caches i et år, så skifter et
 * logo, SKAL tallet i filnavnet tælle op.
 */
export const MAIL_LOGOS = { color: 'logo-1.png', cream: 'logo-cream-1.png' } as const;

/**
 * Billederne og filerne i mailen (logoer, ikoner, testguiden) hentes altid fra
 * den rigtige api, også når mailen sendes fra en lokal worker. Ellers peger de
 * på localhost, som modtageren ikke kan nå.
 */
const MAIL_ASSETS_URL = 'https://api.storvify.com/assets';
export function mailAsset(file: string): string {
  return `${MAIL_ASSETS_URL}/${file}`;
}

/**
 * Appen, som gavekort- og testmails linker til. Altid den rigtige, også når
 * mailen sendes lokalt eller udstedes fra en lokal admin: modtageren er en
 * rigtig person, der ikke kan nå localhost.
 */
export const MAIL_APP_URL = 'https://my.storvify.com';

/**
 * Ikonerne for de sociale medier i bunden af mailen, PNG i plum (mails viser
 * ikke SVG). Samme cache-regel: skifter et ikon, SKAL tallet tælle op.
 */
export const MAIL_SOCIAL_ICON_VERSION = 1;
export function mailSocialIcon(id: SocialId): string {
  return `social-${id}-${MAIL_SOCIAL_ICON_VERSION}.png`;
}

export function escape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Logoet i farver på den lyse top. Bredde og højde står i tagget, så mailen
// ikke hopper, mens billedet hentes. Alt-teksten er tom, så der ikke står
// "Storvify" hen over toppen, hvis billedet ikke kan hentes.
function topLogo(): string {
  return `<img src="${escape(mailAsset(MAIL_LOGOS.color))}" width="132" height="35" alt="" style="display:inline-block;border:0;outline:none;width:132px;height:35px">`;
}

// Ikonerne på en række, hvert med link. Alt-teksten er tom som ved logoet;
// title giver navnet, når man holder musen over.
function socialIcons(locale: Locale): string {
  return socialLinks(locale).map(
    ({ id, name, href }) =>
      `<a href="${escape(href)}" title="${escape(name)}" style="display:inline-block;margin:0 7px;text-decoration:none"><img src="${escape(mailAsset(mailSocialIcon(id)))}" width="22" height="22" alt="" style="display:block;border:0;outline:none;width:22px;height:22px"></a>`,
  ).join('');
}

const HELP: Record<Locale, string> = {
  da: 'Spørgsmål? Skriv til support@storvify.com.',
  en: 'Questions? Write to support@storvify.com.',
};

/** Toppen: logo, en lille etiket, overskrift og evt. indledning. Teksten er escapet. */
export function mailHeader(
  { kicker, title, lead }: { kicker: string; title: string; lead?: string },
): string {
  return `<tr><td class="sv-px" align="center" style="background:${SAND};padding:36px 40px 32px;text-align:center">
    <p style="margin:0 0 28px;line-height:0">${topLogo()}</p>
    <p style="margin:0 0 12px"><span style="display:inline-block;background:#ffffff;border-radius:999px;padding:6px 14px;font:700 12px ${FONT};letter-spacing:.12em;text-transform:uppercase;color:${KORAL}">${kicker}</span></p>
    <h1 class="sv-h1" style="margin:0${lead ? ' 0 14px' : ''};font:800 32px/1.15 ${DISPLAY};letter-spacing:-.02em;color:${PLUM}">${title}</h1>
    ${lead ? `<p class="sv-lead" style="margin:0 auto;max-width:480px;font:17px/1.55 ${FONT};color:${PLUM}">${lead}</p>` : ''}
  </td></tr>`;
}

// Supportadressen som vores eget link. Ellers laver Gmail selv et link og
// farver det lyseblåt i mørk tilstand, oven på den lyse footer. Spanet holder
// farven i klienter, der overstyrer linkets egen.
function supportLink(): string {
  const email = 'support@storvify.com';
  return `<a href="mailto:${email}" style="color:${PLUM};text-decoration:underline"><span style="color:${PLUM}">${email}</span></a>`;
}

/**
 * Tallet i en cirkel foran et trin. En tabelcelle med valign, fordi Gmail på
 * mobil forstørrer skriften og linjehøjden, så en fast linjehøjde skubber
 * tallet ud af midten.
 */
export function mailStepNumber(n: number, background: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:separate"><tr><td width="28" height="28" align="center" valign="middle" style="width:28px;height:28px;border-radius:14px;background:${background};color:${PLUM};font:700 14px/1 ${FONT};text-align:center;vertical-align:middle">${n}</td></tr></table>`;
}

/** Footeren i alle mails: sociale medier, hvorfor man får mailen, hjælp og sælgeren. */
export function mailFooter(locale: Locale, reason: string): string {
  return `<tr><td class="sv-px" align="center" style="background:${SAND};padding:24px 32px 20px;font:13px/1.5 ${FONT};color:${PLUM};text-align:center">
    <p style="margin:0 0 16px;line-height:0">${socialIcons(locale)}</p>
    ${reason}<br>${escape(HELP[locale]).replace('support@storvify.com', supportLink())}
    <p style="margin:14px 0 0;font:600 12px ${FONT};color:${MUTED}">&copy; ${new Date().getFullYear()} Storvify &middot; ${escape(CONTROLLER)}</p>
  </td></tr>`;
}

/** Bogen som et kort med titel og logo. Titlen escapes her. */
export function mailBookCard(title: string): string {
  return `<table role="presentation" width="220" cellpadding="0" cellspacing="0" bgcolor="${PLUM}" style="width:220px;background:${PLUM};border-radius:6px 16px 16px 6px">
      <tr><td height="190" valign="top" style="height:190px;padding:28px 24px 0;font:800 22px/1.25 ${DISPLAY};color:${CREME};text-align:left;word-break:break-word">${escape(title)}</td></tr>
      <tr><td style="padding:0 24px 22px;text-align:left"><img src="${escape(mailAsset(MAIL_LOGOS.cream))}" width="94" height="28" alt="" style="display:block;border:0;outline:none;width:94px;height:28px"></td></tr>
    </table>`;
}

/** Den primære knap, i koral. */
export function mailButton(href: string, label: string): string {
  return `<a class="sv-btn" href="${escape(href)}" style="display:inline-block;background:${KORAL};color:#ffffff;text-decoration:none;border-radius:999px;padding:16px 32px;font:700 17px ${FONT}">${label}</a>`;
}

/**
 * Hele dokumentet: boksen med rækkerne. css lægges ind i mobilens media query
 * efter de fælles regler.
 */
export function mailDocument({
  locale,
  title,
  rows,
  css = '',
}: {
  locale: Locale;
  title: string;
  rows: string;
  css?: string;
}): string {
  return `<!doctype html>
<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${title}</title>
<style>
:root{color-scheme:light only}
/* Mobil: mindre skrift og mere plads til indholdet. Klienter uden media queries får desktop-udgaven. */
@media (max-width:600px){
  .sv-outer{padding:0!important}
  .sv-box{border-radius:0!important}
  .sv-px{padding-left:20px!important;padding-right:20px!important}
  .sv-h1{font-size:26px!important}
  .sv-lead{font-size:16px!important}
  .sv-btn{display:block!important;padding:14px 20px!important;font-size:16px!important}
  ${css}
}
</style></head>
<body style="margin:0;padding:0;background:${CREME}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREME}"><tr><td class="sv-outer" align="center" style="padding:24px 12px">
<table class="sv-box" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
${rows}
</table>
</td></tr></table>
</body></html>`;
}
