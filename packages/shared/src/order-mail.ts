import { TIME_ZONE } from './time';
import { CONTROLLER } from './legal';
import type { Locale } from './locale';
import {
  DISPLAY,
  escape,
  FONT,
  mailButton,
  mailDocument,
  mailFooter,
  mailHeader,
  mailStepNumber,
  MUTED,
  PLUM,
  SAND,
} from './mail-layout';

export interface OrderForMail {
  locale: Locale;
  name: string | null;
  title: string;
  number: number;
  pages: number;
  // I øre. 0, når gavekortet betalte det hele.
  amount: number;
  currency: string;
  // Hvornår brugeren gav afkald på fortrydelsesretten (fluebenet); null for
  // køb fra før fluebenet.
  withdrawalWaivedAt: Date | null;
  // Køberen har betalt for en andens bog og kan ikke selv åbne den.
  forOther?: { name: string | null } | null;
  // Bogen, eller ordren, når bogen er en andens.
  url: string;
}

const TEXT = {
  da: {
    subject: (o: OrderForMail) => `Tak for dit køb af "${o.title}"`,
    kicker: 'Ordrebekræftelse',
    title: 'Tak for dit køb',
    hello: (o: OrderForMail) => (o.name ? `Hej ${o.name}` : 'Hej'),
    thanks: (o: OrderForMail) =>
      o.forOther
        ? `Du har betalt for "${o.title}". Vi har skrevet til ${o.forOther.name ?? 'den, bogen handler om'}, at vi går i gang med resten.`
        : `Vi skriver nu resten af "${o.title}", og du får en mail, når bogen er klar til at blive læst.`,
    button: 'Se din bog',
    buttonOrder: 'Se din ordre',
    order: 'Ordre nr.',
    book: 'Bog',
    length: 'Længde',
    pages: (o: OrderForMail) => `${o.pages} sider med lydbog`,
    paid: 'Betalt',
    vat: 'Heraf moms',
    inclVat: 'inkl. moms',
    gift: 'Med dit gavekort',
    nextTitle: 'Det sker nu',
    next: [
      ['Vi skriver resten', 'Kapitel for kapitel ud fra dine svar.'],
      ['Du læser den igennem', 'Ret det, der ikke passer, og godkend teksten.'],
      ['Bogen bliver læst op', 'Når teksten er godkendt, laver vi lydbogen.'],
    ],
    withdrawalTitle: 'Fortrydelsesret',
    withdrawal: (date: string) =>
      `Den ${date} bad du os gå i gang med bogen med det samme og bekræftede, at du ikke kan fortryde købet, når vi er gået i gang. Vi er gået i gang, så købet kan ikke fortrydes.`,
    see: (o: OrderForMail) => `${o.forOther ? 'Se din ordre' : 'Se din bog'}: ${o.url}`,
    bye: 'Venlig hilsen\nStorvify',
    footer: 'Du får denne mail, fordi du har købt en bog hos Storvify.',
  },
  en: {
    subject: (o: OrderForMail) => `Thank you for buying "${o.title}"`,
    kicker: 'Order confirmation',
    title: 'Thank you for your purchase',
    hello: (o: OrderForMail) => (o.name ? `Hi ${o.name}` : 'Hi'),
    thanks: (o: OrderForMail) =>
      o.forOther
        ? `You have paid for "${o.title}". We have told ${o.forOther.name ?? 'the storyteller'} that we are starting on the rest.`
        : `We are now writing the rest of "${o.title}", and you will get an email when the book is ready to read.`,
    button: 'See your book',
    buttonOrder: 'See your order',
    order: 'Order no.',
    book: 'Book',
    length: 'Length',
    pages: (o: OrderForMail) => `${o.pages} pages with audiobook`,
    paid: 'Paid',
    vat: 'Including VAT',
    inclVat: 'incl. VAT',
    gift: 'With your gift card',
    nextTitle: 'What happens now',
    next: [
      ['We write the rest', 'Chapter by chapter from your answers.'],
      ['You read it through', 'Fix anything that is not right, and approve the text.'],
      ['The book is read aloud', 'Once the text is approved, we make the audiobook.'],
    ],
    withdrawalTitle: 'Right of withdrawal',
    withdrawal: (date: string) =>
      `On ${date} you asked us to start on the book right away and confirmed that you cannot withdraw from the purchase once we have started. We have started, so the purchase cannot be withdrawn.`,
    see: (o: OrderForMail) => `${o.forOther ? 'See your order' : 'See your book'}: ${o.url}`,
    bye: 'Kind regards\nStorvify',
    footer: 'You are receiving this email because you bought a book from Storvify.',
  },
} as const;

/**
 * Ordrebekræftelsen, når en bog er betalt (docs/DOMAIN.md, "Smagsprøve og
 * betaling"). Den bekræfter også afkaldet på fortrydelsesretten på et varigt
 * medium, som forbrugeraftaleloven kræver. HTML i samme ramme som de andre
 * mails (mail-layout.ts) med en tekstudgave ved siden af.
 */
export function orderMail(
  order: OrderForMail,
): { subject: string; text: string; html: string } {
  const t = TEXT[order.locale];
  const tag = order.locale === 'da' ? 'da-DK' : 'en-GB';
  const money = (amount: number) =>
    new Intl.NumberFormat(tag, {
      style: 'currency',
      currency: order.currency.toUpperCase(),
    }).format(amount / 100);
  const date = order.withdrawalWaivedAt
    ? new Intl.DateTimeFormat(tag, {
        dateStyle: 'long',
        timeStyle: 'short',
        timeZone: TIME_ZONE,
      }).format(order.withdrawalWaivedAt)
    : null;
  // Prisen er inkl. 25 % moms, så momsen er en femtedel af beløbet.
  const vat = money(Math.round(order.amount / 5));
  const paid = order.amount > 0 ? `${money(order.amount)} ${t.inclVat}` : t.gift;

  const text = [
    t.hello(order),
    `${t.title}. ${t.thanks(order)}`,
    [
      `${t.order} ${order.number}`,
      `${order.title}, ${t.pages(order)}`,
      `${t.paid}: ${paid}${order.amount > 0 ? ` (${t.vat.toLowerCase()} ${vat})` : ''}`,
    ].join('\n'),
    ...(date ? [`${t.withdrawalTitle}\n${t.withdrawal(date)}`] : []),
    t.see(order),
    `${t.bye}\n${CONTROLLER}`,
  ].join('\n\n');

  const line = (label: string, value: string, last = false) =>
    `<tr><td style="padding:12px 0;${last ? '' : `border-bottom:1px solid ${SAND};`}font:15px ${FONT};color:${MUTED}">${escape(label)}</td><td align="right" style="padding:12px 0;${last ? '' : `border-bottom:1px solid ${SAND};`}font:700 15px ${FONT};color:${PLUM}">${escape(value)}</td></tr>`;
  const lines = [
    line(t.order, String(order.number)),
    line(t.book, order.title),
    line(t.length, t.pages(order)),
    ...(order.amount > 0
      ? [line(t.paid, paid), line(t.vat, vat, true)]
      : [line(t.paid, paid, true)]),
  ].join('');
  const steps = t.next
    .map(
      ([title, body], i) => `<tr><td style="padding:6px 0;vertical-align:top;width:36px">
        ${mailStepNumber(i + 1, SAND)}
      </td><td style="padding:6px 0;font:15px/1.5 ${FONT};color:${PLUM}"><strong>${escape(title)}</strong><br>${escape(body)}</td></tr>`,
    )
    .join('');
  const heading = (value: string) =>
    `<h2 style="margin:0 0 8px;font:800 18px ${DISPLAY};color:${PLUM}">${escape(value)}</h2>`;

  const html = mailDocument({
    locale: order.locale,
    title: escape(t.subject(order)),
    rows: `${mailHeader({ kicker: escape(t.kicker), title: escape(t.title), lead: escape(t.thanks(order)) })}
  <tr><td class="sv-px" style="padding:28px 40px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px solid ${SAND};border-radius:16px"><tr><td style="padding:4px 20px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lines}</table>
    </td></tr></table>
  </td></tr>
  <tr><td class="sv-px" align="center" style="padding:24px 32px 0">${mailButton(order.url, escape(order.forOther ? t.buttonOrder : t.button))}</td></tr>
  ${
    // Trinene er for den, der laver bogen.
    order.forOther
      ? ''
      : `<tr><td class="sv-px" style="padding:28px 40px 0">
    ${heading(t.nextTitle)}
    <table role="presentation" cellpadding="0" cellspacing="0">${steps}</table>
  </td></tr>`
  }
  ${
    date
      ? `<tr><td class="sv-px" style="padding:24px 40px 0">
    ${heading(t.withdrawalTitle)}
    <p style="margin:0;font:14px/1.55 ${FONT};color:${PLUM}">${escape(t.withdrawal(date))}</p>
  </td></tr>`
      : ''
  }
  <tr><td style="height:28px;line-height:0;font-size:0">&nbsp;</td></tr>
  ${mailFooter(order.locale, escape(t.footer))}`,
  });

  return { subject: t.subject(order), text, html };
}
