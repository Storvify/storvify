import { formatGiftCode, type Locale } from '@storvify/shared';
import da from '../mail/i18n/da.json';
import en from '../mail/i18n/en.json';

const MESSAGES: Record<Locale, Record<string, string>> = { da, en };

// Designets farver ("Gavekort - email"). Mailklienter kender ikke appens tema.
const PLUM = '#45062A';
const CREME = '#FFF3F0';
const ROSA = '#FCE7E2';
const KORAL = '#FF665E';
const MINT = '#18D8B6';
const FONT = "'DM Sans', Arial, sans-serif";
const DISPLAY = "'Nunito', Arial, sans-serif";

interface GiftForMail {
  id: string;
  code: string;
  recipientName: string;
  fromName: string;
  message: string | null;
  locale: Locale;
}

interface Mail {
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

function filler(gift: GiftForMail, url: string) {
  const messages = MESSAGES[gift.locale];
  return (key: string) =>
    (messages[key] ?? '')
      .replaceAll('{from}', gift.fromName)
      .replaceAll('{recipient}', gift.recipientName)
      .replaceAll('{code}', formatGiftCode(gift.code))
      .replaceAll('{url}', url);
}

/**
 * Mailen til modtageren (designet "Gavekort - email"): plum top, gavekortet
 * med hilsenen, knap til indløsning og "Sådan virker det". Kun tabeller og
 * inline styles, og alle værdier escapes. Tekstudgaven sendes ved siden af.
 */
export function giftMail(gift: GiftForMail, appUrl: string): Mail {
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

  const html = `<!doctype html>
<html lang="${gift.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t('gift.subject')}</title>
<style>
/* Mobil: mindre skrift og mere plads til indholdet. Klienter uden media queries får desktop-udgaven. */
@media (max-width:600px){
  .sv-outer{padding:0!important}
  .sv-box{border-radius:0!important}
  .sv-px{padding-left:20px!important;padding-right:20px!important}
  .sv-card{padding-left:18px!important;padding-right:18px!important}
  .sv-h1{font-size:24px!important}
  .sv-lead{font-size:16px!important}
  .sv-msg{font-size:19px!important}
  .sv-code{float:none!important;display:block!important;margin-top:6px}
  .sv-btn{display:block!important;padding:14px 20px!important;font-size:16px!important}
}
</style></head>
<body style="margin:0;padding:0;background:${CREME}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREME}"><tr><td class="sv-outer" align="center" style="padding:24px 12px">
<table class="sv-box" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
  <tr><td class="sv-px" style="background:${PLUM};padding:20px 32px;font:800 22px ${DISPLAY};color:${CREME}">Storvify</td></tr>
  <tr><td class="sv-px" style="padding:32px 32px 8px">
    <p style="margin:0 0 8px;font:700 13px ${FONT};letter-spacing:.08em;text-transform:uppercase;color:${KORAL}">${t('giftHtml.kicker')}</p>
    <h1 class="sv-h1" style="margin:0 0 12px;font:800 28px/1.2 ${DISPLAY};color:${PLUM}">${t('giftHtml.title')}</h1>
    <p class="sv-lead" style="margin:0;font:17px/1.5 ${FONT};color:${PLUM}">${t('giftHtml.lead')}</p>
  </td></tr>
  <tr><td class="sv-px" style="padding:24px 32px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PLUM};border-radius:16px">
      <tr><td class="sv-card" style="padding:24px 24px 8px;font:800 16px ${DISPLAY};color:${CREME}">Storvify
        <span style="float:right;background:${KORAL};color:#ffffff;border-radius:999px;padding:4px 10px;font:700 12px ${FONT}">${t('giftHtml.badge')}</span></td></tr>
      <tr><td class="sv-card" style="padding:8px 24px 0;font:15px ${FONT};color:${ROSA}">${t('giftHtml.to')}</td></tr>
      <tr><td class="sv-card sv-msg" style="padding:8px 24px 16px;font:700 22px/1.3 ${DISPLAY};color:${CREME}">${gift.message ? escape(gift.message) : t('giftHtml.defaultMessage')}</td></tr>
      <tr><td class="sv-card" style="padding:0 24px 24px;font:15px ${FONT};color:${ROSA}">${t('giftHtml.from')}
        <span class="sv-code" style="float:right;font:700 15px monospace;letter-spacing:.1em;color:${CREME}">${escape(formatGiftCode(gift.code))}</span></td></tr>
    </table>
  </td></tr>
  <tr><td class="sv-px" align="center" style="padding:0 32px 8px">
    <a class="sv-btn" href="${escape(url)}" style="display:inline-block;background:${KORAL};color:#ffffff;text-decoration:none;border-radius:999px;padding:16px 32px;font:700 17px ${FONT}">${t('giftHtml.button')}</a>
  </td></tr>
  <tr><td class="sv-px" style="padding:8px 32px 24px;font:14px/1.5 ${FONT};color:${PLUM};text-align:center">${t('giftHtml.fallback')}</td></tr>
  <tr><td class="sv-px" style="padding:0 32px 24px">
    <h2 style="margin:0 0 8px;font:800 18px ${DISPLAY};color:${PLUM}">${t('giftHtml.howTitle')}</h2>
    <table role="presentation" cellpadding="0" cellspacing="0">${steps}</table>
  </td></tr>
  <tr><td class="sv-px" style="background:${ROSA};padding:20px 32px;font:13px/1.5 ${FONT};color:${PLUM}">${t('giftHtml.footer')}</td></tr>
</table>
</td></tr></table>
</body></html>`;

  return {
    subject: fill('gift.subject'),
    text: fill('gift.text').replace('{message}', note),
    html,
  };
}

/** Samme mail som modtagerens, til køberen, der bad om en kopi. */
export function giftCopyMail(gift: GiftForMail, appUrl: string): Mail {
  const mail = giftMail(gift, appUrl);
  return { ...mail, subject: `${MESSAGES[gift.locale]['gift.copyPrefix']}${mail.subject}` };
}

/** Til køberen, når modtageren har indløst gaven. */
export function giftThanksMail(gift: GiftForMail, appUrl: string): Omit<Mail, 'html'> {
  const fill = filler(gift, `${appUrl}/gifts/${gift.id}`);
  return { subject: fill('giftThanks.subject'), text: fill('giftThanks.text') };
}
