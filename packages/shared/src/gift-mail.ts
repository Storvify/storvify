import type { GiftIssueReason } from './admin-customers';
import { formatGiftCode, giftExpiresOn } from './gift';
import da from './i18n/gift-mail.da.json';
import en from './i18n/gift-mail.en.json';
import type { Locale } from './locale';
import { SOCIALS, type SocialId } from './socials';

// Gavekortets mails. Ligger her og ikke i workeren, så admin kan vise mailen,
// før et gavekort udstedes. Workeren sender dem.

const MESSAGES: Record<Locale, Record<string, string>> = { da, en };

// Designets farver ("Gavekort - email"). Mailklienter kender ikke appens tema.
const PLUM = '#45062A';
const CREME = '#FFF3F0';
const ROSA = '#FCE7E2';
const KORAL = '#FF665E';
const MINT = '#18D8B6';
// Dæmpet plum til småtekst. Ikke opacity, som Outlook ignorerer.
const MUTED = '#8A6B79';
const FONT = "'DM Sans', Arial, sans-serif";
const DISPLAY = "'Nunito', Arial, sans-serif";
// Gavekortets forside, samme farver som kortet i appen (gift-card.tsx, "Aftenrød").
// Outlook kender ikke gradienter og viser den plum baggrund.
const CARD_PLUM = '#45062A';
const CARD_CREME = '#FCF6EA';
const CARD_PINK = '#FFD0CB';
const CARD_CORAL = '#FF8A80';
const CARD_FRONT = `linear-gradient(160deg, ${CARD_PLUM} 0%, ${CARD_PLUM} 40%, #A01C47 85%, #C4234F 110%)`;

/**
 * Logoerne i mailen. Api'en serverer dem under /assets, fordi storvify.com og
 * my.storvify.com står bag Cloudflare Access. De caches i et år, så skifter et
 * logo, SKAL tallet i filnavnet tælle op.
 */
export const MAIL_LOGOS = { color: 'logo-1.png', cream: 'logo-cream-1.png' } as const;

/**
 * Testguiden som PDF, eksporteret fra dokumentet "Brugertest af Storvify:
 * vejledning og opgaver". Api'en serverer den som logoerne og med samme cache,
 * så rettes guiden, SKAL tallet i filnavnet tælle op.
 */
export const TEST_GUIDE_PDF = 'brugertest-1.pdf';

/**
 * Ikonerne for de sociale medier i bunden af mailen, PNG i plum (mails viser
 * ikke SVG). Samme cache-regel: skifter et ikon, SKAL tallet tælle op.
 */
export const MAIL_SOCIAL_ICON_VERSION = 1;
export function mailSocialIcon(id: SocialId): string {
  return `social-${id}-${MAIL_SOCIAL_ICON_VERSION}.png`;
}

// Ikonerne på en række, hvert med link. Alt-teksten er tom som ved logoet;
// title giver navnet, når man holder musen over.
function socialIcons(apiUrl: string): string {
  return SOCIALS.map(
    ({ id, name, href }) =>
      `<a href="${escape(href)}" title="${escape(name)}" style="display:inline-block;margin:0 7px;text-decoration:none"><img src="${escape(`${apiUrl}/assets/${mailSocialIcon(id)}`)}" width="22" height="22" alt="" style="display:block;border:0;outline:none;width:22px;height:22px"></a>`,
  ).join('');
}

// Google-formularen, hvor testbrugeren uploader optagelsen og svarer på seks spørgsmål.
const TEST_UPLOAD_URL = 'https://forms.gle/px2pNCVyTy5QTtUQ8';

// Logoet i farver på den lyse top. Bredde og højde står i tagget, så mailen
// ikke hopper, mens billedet hentes. Alt-teksten er tom, så der ikke står
// "Storvify" hen over toppen, hvis billedet ikke kan hentes.
function topLogo(apiUrl: string): string {
  return `<img src="${escape(`${apiUrl}/assets/${MAIL_LOGOS.color}`)}" width="132" height="35" alt="" style="display:inline-block;border:0;outline:none;width:132px;height:35px">`;
}

export interface GiftForMail {
  id: string;
  code: string;
  recipientName: string;
  fromName: string;
  message: string | null;
  locale: Locale;
  extraPages: number;
  // Gyldigheden regnes fra betalingen. Null i admins forhåndsvisning: så fra i dag.
  paidAt: Date | null;
  // Sat for et gavekort, vi har udstedt uden betaling.
  issueReason: GiftIssueReason | null;
}

export interface GiftMail {
  subject: string;
  text: string;
  html: string;
}

function escape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function expires(gift: GiftForMail): string {
  const day = giftExpiresOn(gift.paidAt ?? new Date(), gift.issueReason);
  return new Intl.DateTimeFormat(gift.locale === 'da' ? 'da-DK' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00Z`));
}

function filler(gift: GiftForMail, url: string) {
  const messages = MESSAGES[gift.locale];
  return (key: string) =>
    (messages[key] ?? '')
      .replaceAll('{from}', gift.fromName)
      .replaceAll('{recipient}', gift.recipientName)
      .replaceAll('{code}', formatGiftCode(gift.code))
      .replaceAll('{expires}', expires(gift))
      .replaceAll('{pages}', String(gift.extraPages))
      .replaceAll('{url}', url);
}

/**
 * Mailen til modtageren: lys top med overskriften, hilsenen som citat, gavekortet
 * som i appen (sloganet, til, fra og koden), knap til indløsning og "Sådan virker det". Kun tabeller og
 * inline styles, og alle værdier escapes. Tekstudgaven sendes ved siden af.
 */
export function giftMail(gift: GiftForMail, appUrl: string, apiUrl: string): GiftMail {
  if (gift.issueReason === 'test') return testMail(gift, appUrl, apiUrl);
  const url = `${appUrl}/gift/${gift.code}`;
  const fill = filler(gift, url);
  const t = (key: string) => escape(fill(key));
  const note = gift.message ? `\n\n${fill('gift.message')}\n${gift.message}` : '';
  const steps = [1, 2, 3]
    .map(
      (n) => `<tr><td style="padding:8px 0;vertical-align:top;width:36px">
        <div style="width:28px;height:28px;border-radius:14px;background:${n === 1 ? MINT : ROSA};color:${PLUM};font:700 14px/28px ${FONT};text-align:center">${n}</div>
      </td><td style="padding:8px 0;font:15px/1.5 ${FONT};color:${PLUM}">
        <strong>${t(`giftHtml.step${n}Title`)}</strong><br>${t(`giftHtml.step${n}Text`)}
      </td></tr>`,
    )
    .join('');

  // Hilsenen står over kortet som et citat. Kortet har altid sloganet, som i appen.
  const greeting = gift.message
    ? `<tr><td class="sv-px" style="padding:28px 40px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px solid ${ROSA};border-radius:16px">
      <tr><td class="sv-quote" style="padding:20px 24px 4px;font:800 56px/0.6 ${DISPLAY};color:${KORAL}">&ldquo;</td></tr>
      <tr><td class="sv-quote sv-msg" style="padding:4px 24px 8px;font:italic 400 19px/1.5 ${DISPLAY};color:${PLUM}">${escape(gift.message).replaceAll('\n', '<br>')}</td></tr>
      <tr><td class="sv-quote" style="padding:4px 24px 20px;font:700 14px ${FONT};color:${PLUM}">${t('giftHtml.messageFrom')}</td></tr>
    </table>
  </td></tr>`
    : '';

  const html = `<!doctype html>
<html lang="${gift.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t('gift.subject')}</title>
<style>
/* Mobil: mindre skrift og mere plads til indholdet. Klienter uden media queries får desktop-udgaven. */
@media (max-width:600px){
  .sv-outer{padding:0!important}
  .sv-box{border-radius:0!important}
  .sv-px{padding-left:20px!important;padding-right:20px!important}
  .sv-quote{padding-left:18px!important;padding-right:18px!important}
  .sv-card{padding-left:18px!important;padding-right:18px!important}
  .sv-card-top{padding-top:18px!important}
  .sv-card-bottom{padding-bottom:18px!important}
  .sv-h1{font-size:26px!important}
  .sv-lead{font-size:16px!important}
  .sv-msg{font-size:17px!important}
  /* Kortets tekster er mindre på mobil, så kortet ikke fylder hele skærmen. */
  .sv-slogan{font-size:20px!important}
  .sv-badge{font-size:9px!important}
  .sv-small{font-size:12px!important}
  .sv-code{font-size:11px!important}
  .sv-gap{height:20px!important}
  .sv-btn{display:block!important;padding:14px 20px!important;font-size:16px!important}
}
</style></head>
<body style="margin:0;padding:0;background:${CREME}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREME}"><tr><td class="sv-outer" align="center" style="padding:24px 12px">
<table class="sv-box" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
  <tr><td class="sv-px" align="center" style="background:${ROSA};padding:36px 40px 32px;text-align:center">
    <p style="margin:0 0 28px;line-height:0">${topLogo(apiUrl)}</p>
    <p style="margin:0 0 12px"><span style="display:inline-block;background:#ffffff;border-radius:999px;padding:6px 14px;font:700 12px ${FONT};letter-spacing:.12em;text-transform:uppercase;color:${KORAL}">${t('giftHtml.kicker')}</span></p>
    <h1 class="sv-h1" style="margin:0 0 14px;font:800 32px/1.15 ${DISPLAY};letter-spacing:-.02em;color:${PLUM}">${t('giftHtml.title')}</h1>
    <p class="sv-lead" style="margin:0 auto;max-width:420px;font:17px/1.55 ${FONT};color:${PLUM}">${t('giftHtml.lead')}</p>
  </td></tr>
  ${greeting}
  <tr><td class="sv-px" style="padding:28px 40px">
    <!--[if mso]><table role="presentation" width="480" cellpadding="0" cellspacing="0"><tr><td bgcolor="${CARD_PLUM}"><![endif]-->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${CARD_PLUM}" style="background:${CARD_PLUM};background-image:${CARD_FRONT};border-radius:18px;color:${CARD_CREME}">
      <tr><td class="sv-card sv-card-top" style="padding:26px 28px 0">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
          <td class="sv-logo"><img src="${escape(`${apiUrl}/assets/${MAIL_LOGOS.cream}`)}" width="94" height="28" alt="" style="display:block;border:0;outline:none;width:94px;height:28px"></td>
          <td class="sv-badge" align="right" style="font:500 11px ${FONT};letter-spacing:.14em;text-transform:uppercase;color:${CARD_PINK}">${t('giftHtml.badge')}</td>
        </tr></table>
      </td></tr>
      <tr><td class="sv-gap" style="height:44px;line-height:0;font-size:0">&nbsp;</td></tr>
      <tr><td class="sv-card sv-small" style="padding:0 28px 8px;font:14px ${FONT};color:${CARD_PINK}">${t('giftHtml.to')}</td></tr>
      <tr><td class="sv-card sv-slogan" style="padding:0 28px;font:400 30px/1.08 ${DISPLAY};letter-spacing:-.03em;color:${CARD_CREME}">${t('giftHtml.slogan1')}<br><span style="font-weight:600;color:${CARD_CORAL}">${t('giftHtml.slogan2')}</span></td></tr>
      <tr><td class="sv-gap" style="height:44px;line-height:0;font-size:0">&nbsp;</td></tr>
      <tr><td class="sv-card sv-card-bottom" style="padding:0 28px 24px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
          <td class="sv-small" style="font:13px ${FONT};color:${CARD_CREME};opacity:.8">${t('giftHtml.from')}</td>
          <td class="sv-code" align="right" style="font:700 13px monospace;letter-spacing:.1em;color:${CARD_CREME};white-space:nowrap">${escape(formatGiftCode(gift.code))}</td>
        </tr></table>
      </td></tr>
    </table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
  <tr><td class="sv-px" align="center" style="padding:0 32px 8px">
    <a class="sv-btn" href="${escape(url)}" style="display:inline-block;background:${KORAL};color:#ffffff;text-decoration:none;border-radius:999px;padding:16px 32px;font:700 17px ${FONT}">${t('giftHtml.button')}</a>
  </td></tr>
  <tr><td class="sv-px" style="padding:16px 40px 4px;font:15px/1.5 ${FONT};color:${PLUM};text-align:center">${t('giftHtml.fallback').replace('{site}', `<a href="https://${t('giftHtml.fallbackSite')}" style="font-weight:700;color:${PLUM}">${t('giftHtml.fallbackSite')}</a>`)}</td></tr>
  <tr><td class="sv-px" align="center" style="padding:8px 40px 28px">
    <span style="display:inline-block;background:${CREME};border:2px dashed ${ROSA};border-radius:12px;padding:12px 20px;font:700 20px monospace;letter-spacing:.12em;color:${PLUM};white-space:nowrap">${escape(formatGiftCode(gift.code))}</span>
    <p style="margin:12px 0 0;font:14px/1.5 ${FONT};color:${PLUM}">${t('giftHtml.validUntil')}${gift.extraPages > 0 ? ` &middot; ${t('giftHtml.extraPages')}` : ''}</p>
  </td></tr>
  <tr><td class="sv-px" style="padding:0 32px 24px">
    <h2 style="margin:0 0 8px;font:800 18px ${DISPLAY};color:${PLUM}">${t('giftHtml.howTitle')}</h2>
    <table role="presentation" cellpadding="0" cellspacing="0">${steps}</table>
  </td></tr>
  <tr><td class="sv-px" style="background:${ROSA};padding:20px 32px;font:13px/1.5 ${FONT};color:${PLUM}">${t(gift.issueReason ? 'giftHtml.footerIssued' : 'giftHtml.footer')}</td></tr>
</table>
</td></tr></table>
</body></html>`;

  return {
    subject: fill('gift.subject'),
    text: fill('gift.text').replace('{message}', note),
    html,
  };
}

/**
 * Mailen til en testbruger (gavekort udstedt med grunden "Test"). Den er
 * testens vejledning: sådan foregår det, opgaverne, gavekortet og hvor
 * optagelsen uploades, med et link til hele guiden som PDF. Knappen går til
 * appen, ikke til indløsning, for gavekortet bruges først til sidst. Intet
 * gavekort og ingen hilsen. Svar på mailen lander i Henvendelser i admin.
 */
function testMail(gift: GiftForMail, appUrl: string, apiUrl: string): GiftMail {
  const fill = filler(gift, appUrl);
  const t = (key: string) => escape(fill(key));
  const guideUrl = `${apiUrl}/assets/${TEST_GUIDE_PDF}`;
  const numbered = (keys: string[]) =>
    keys
      .map(
        (key, i) => `<tr><td style="padding:6px 0;vertical-align:top;width:36px">
        <div style="width:26px;height:26px;border-radius:13px;background:${ROSA};color:${PLUM};font:700 13px/26px ${FONT};text-align:center">${i + 1}</div>
      </td><td style="padding:6px 0;font:15px/1.5 ${FONT};color:${PLUM}">${t(key)}</td></tr>`,
      )
      .join('');
  const heading = (key: string) =>
    `<h2 style="margin:0 0 8px;font:800 18px ${DISPLAY};color:${PLUM}">${t(key)}</h2>`;
  const paragraph = (key: string) =>
    `<p style="margin:12px 0 0;font:15px/1.55 ${FONT};color:${PLUM}">${t(key)}</p>`;

  const html = `<!doctype html>
<html lang="${gift.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t('test.subject')}</title>
<style>
@media (max-width:600px){
  .sv-outer{padding:0!important}
  .sv-box{border-radius:0!important}
  .sv-px{padding-left:20px!important;padding-right:20px!important}
  .sv-h1{font-size:26px!important}
  .sv-lead{font-size:16px!important}
  .sv-btn{display:block!important;padding:14px 20px!important;font-size:16px!important}
}
</style></head>
<body style="margin:0;padding:0;background:${CREME}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREME}"><tr><td class="sv-outer" align="center" style="padding:24px 12px">
<table class="sv-box" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
  <tr><td class="sv-px" align="center" style="background:${ROSA};padding:36px 40px 32px;text-align:center">
    <p style="margin:0 0 28px;line-height:0">${topLogo(apiUrl)}</p>
    <p style="margin:0 0 12px"><span style="display:inline-block;background:#ffffff;border-radius:999px;padding:6px 14px;font:700 12px ${FONT};letter-spacing:.12em;text-transform:uppercase;color:${KORAL}">${t('test.kicker')}</span></p>
    <h1 class="sv-h1" style="margin:0 0 14px;font:800 32px/1.15 ${DISPLAY};letter-spacing:-.02em;color:${PLUM}">${t('test.title')}</h1>
    <p class="sv-lead" style="margin:0 auto;max-width:480px;font:17px/1.55 ${FONT};color:${PLUM}">${t('test.lead')}</p>
  </td></tr>
  <tr><td class="sv-px" align="center" style="padding:32px 32px 8px">
    <a class="sv-btn" href="${escape(appUrl)}" style="display:inline-block;background:${KORAL};color:#ffffff;text-decoration:none;border-radius:999px;padding:16px 32px;font:700 17px ${FONT}">${t('test.button')}</a>
  </td></tr>
  <tr><td class="sv-px" style="padding:24px 40px 0">
    ${heading('test.stepsTitle')}
    <table role="presentation" cellpadding="0" cellspacing="0">${numbered(['test.step1', 'test.step2', 'test.step3'])}</table>
    <p style="margin:12px 0 0;font:15px/1.55 ${FONT};color:${PLUM}">${t('test.guideLead')} <a href="${escape(guideUrl)}" style="font-weight:700;color:${PLUM}">${t('test.guide')}</a></p>
  </td></tr>
  <tr><td class="sv-px" style="padding:28px 40px 0">
    ${heading('test.tasksTitle')}
    <p style="margin:0 0 8px;font:15px/1.55 ${FONT};color:${PLUM}">${t('test.tasksLead')}</p>
    <table role="presentation" cellpadding="0" cellspacing="0">${numbered(['test.task1', 'test.task2', 'test.task3', 'test.task4', 'test.task5', 'test.task6'])}</table>
    ${paragraph('test.tasksNote')}
  </td></tr>
  <tr><td class="sv-px" style="padding:28px 40px 0">
    ${heading('test.giftTitle')}
    <p style="margin:0;font:15px/1.55 ${FONT};color:${PLUM}">${t('test.gift')}</p>
  </td></tr>
  <tr><td class="sv-px" align="center" style="padding:16px 40px 0">
    <span style="display:inline-block;background:${CREME};border:2px dashed ${ROSA};border-radius:12px;padding:12px 20px;font:700 20px monospace;letter-spacing:.12em;color:${PLUM};white-space:nowrap">${escape(formatGiftCode(gift.code))}</span>
    <p style="margin:12px 0 0;font:14px/1.5 ${FONT};color:${PLUM}">${t('giftHtml.validUntil')}${gift.extraPages > 0 ? ` &middot; ${t('giftHtml.extraPages')}` : ''}</p>
  </td></tr>
  <tr><td class="sv-px" style="padding:28px 40px 0">
    ${heading('test.doneTitle')}
    <p style="margin:0;font:15px/1.55 ${FONT};color:${PLUM}">${t('test.done')}</p>
  </td></tr>
  <tr><td class="sv-px" align="center" style="padding:20px 32px 0">
    <a class="sv-btn" href="${escape(TEST_UPLOAD_URL)}" style="display:inline-block;border:2px solid ${KORAL};color:${PLUM};text-decoration:none;border-radius:999px;padding:14px 28px;font:700 16px ${FONT}">${t('test.upload')}</a>
  </td></tr>
  <tr><td class="sv-px" style="padding:24px 40px 28px">
    <table role="presentation" width="70%" align="center" cellpadding="0" cellspacing="0"><tr><td style="font:13px/1.55 ${FONT};color:${MUTED};text-align:center">${t('test.privacy')}</td></tr></table>
  </td></tr>
  <tr><td class="sv-px" align="center" style="background:${ROSA};padding:24px 32px 20px;font:13px/1.5 ${FONT};color:${PLUM};text-align:center">
    <p style="margin:0 0 16px;line-height:0">${socialIcons(apiUrl)}</p>
    ${t('test.footer')}<br>${t('test.footerHelp')}
    <p style="margin:14px 0 0;font:600 12px ${FONT};color:${MUTED}">&copy; ${new Date().getFullYear()} Storvify</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = fill('test.text').replace('{guide}', guideUrl).replace('{upload}', TEST_UPLOAD_URL);
  return { subject: fill('test.subject'), text, html };
}

/** Samme mail som modtagerens, til køberen, der bad om en kopi. */
export function giftCopyMail(gift: GiftForMail, appUrl: string, apiUrl: string): GiftMail {
  const mail = giftMail(gift, appUrl, apiUrl);
  return { ...mail, subject: `${MESSAGES[gift.locale]['gift.copyPrefix']}${mail.subject}` };
}

/** Til køberen, når modtageren har indløst gaven. */
export function giftThanksMail(gift: GiftForMail, appUrl: string): Omit<GiftMail, 'html'> {
  const fill = filler(gift, `${appUrl}/gifts/${gift.id}`);
  return { subject: fill('giftThanks.subject'), text: fill('giftThanks.text') };
}
