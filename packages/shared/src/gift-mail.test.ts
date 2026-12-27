import { describe, expect, it } from 'vitest';
import { giftMail, TEST_GUIDE_PDF, type GiftForMail } from './gift-mail';
import { MAIL_LOGOS, mailSocialIcon } from './mail-layout';
import { socialLinks } from './socials';

const APP = 'https://my.storvify.com';
const API = 'https://api.storvify.com';

const gift: GiftForMail = {
  id: 'g1',
  code: 'ABCDEFGHJKLM',
  recipientName: 'Anna',
  fromName: 'Peter',
  message: null,
  locale: 'da',
  extraPages: 0,
  paidAt: new Date('2026-11-22T10:00:00Z'),
  issueReason: null,
};

describe('giftMail', () => {
  it('viser, hvor længe gavekortet kan indløses: tre år fra betalingen', () => {
    const mail = giftMail(gift);
    expect(mail.html).toContain('22. november 2029');
    expect(mail.text).toContain('22. november 2029');
  });

  it('siger, om gaven dækker en kort bog eller også hele livet', () => {
    const short = giftMail(gift);
    const life = giftMail({ ...gift, extraPages: 10 });
    for (const body of ['html', 'text'] as const) {
      expect(short[body]).toContain('Det, jeg vil give videre');
      expect(short[body]).not.toContain('Hele mit liv');
      expect(life[body]).toContain('Hele mit liv');
    }
  });

  it('siger ikke "via Storvify" om et gavekort, vi selv har udstedt', () => {
    const mail = giftMail({ ...gift, fromName: 'Storvify', issueReason: 'compensation' });
    expect(mail.html).toContain('fordi Storvify har givet dig en gave');
    expect(mail.html).not.toContain('via Storvify');
  });

  it('sender testmailen, ikke gavekortet, til en testbruger', () => {
    const mail = giftMail({ ...gift, fromName: 'Storvify', issueReason: 'test' });
    expect(mail.subject).toBe('Tak fordi du vil teste Storvify');
    expect(mail.html).toContain('ABCD-EFGH-JKLM');
    expect(mail.html).not.toContain('Gavebevis');
  });

  it('giver testbrugeren guiden og uploadformularen, og knappen åbner gavekortet', () => {
    const mail = giftMail({ ...gift, fromName: 'Storvify', issueReason: 'test' });
    for (const body of [mail.html, mail.text]) {
      expect(body).toContain(`${API}/assets/${TEST_GUIDE_PDF}`);
      expect(body).toContain('https://forms.gle/px2pNCVyTy5QTtUQ8');
      expect(body).toContain(`${APP}/gift/ABCDEFGHJKLM`);
    }
  });

  // Folk klikker på knappen med det samme og glemmer at optage.
  it('beder om skærmoptagelsen, før testen startes', () => {
    const mail = giftMail({ ...gift, fromName: 'Storvify', issueReason: 'test' });
    for (const body of [mail.html, mail.text]) {
      expect(body.indexOf('skærmoptagelse')).toBeGreaterThan(-1);
      expect(body.indexOf('skærmoptagelse')).toBeLessThan(body.indexOf(`${APP}/gift/ABCDEFGHJKLM`));
    }
  });

  it("henter logoerne fra api'en, som ikke står bag Cloudflare Access", () => {
    const mail = giftMail(gift);
    expect(mail.html).toContain(`${API}/assets/${MAIL_LOGOS.color}`);
    expect(mail.html).toContain(`${API}/assets/${MAIL_LOGOS.cream}`);
    expect(mail.html).not.toContain(`${APP}/assets`);
  });

  it('linker til profilerne på mailens sprog i bunden af gavekortet og testmailen, med ikoner fra api\'en', () => {
    for (const locale of ['da', 'en'] as const) {
      for (const issueReason of [null, 'test'] as const) {
        const mail = giftMail({ ...gift, locale, fromName: 'Storvify', issueReason });
        for (const { id, href } of socialLinks(locale)) {
          expect(mail.html).toContain(`href="${href}"`);
          expect(mail.html).toContain(`${API}/assets/${mailSocialIcon(id)}`);
        }
      }
    }
  });

  // En lokal worker eller admin må aldrig sende en rigtig person til localhost.
  it('linker altid til den rigtige app og api, også når mailen sendes lokalt', () => {
    for (const reason of [null, 'test'] as const) {
      const mail = giftMail({ ...gift, issueReason: reason });
      expect(mail.html).toContain(`${API}/assets/${MAIL_LOGOS.color}`);
      expect(mail.html).toContain(`${APP}/gift/ABCDEFGHJKLM`);
      expect(mail.html + mail.text).not.toContain('localhost');
    }
  });

  it('skriver ikke "Storvify" i stedet for logoet, hvis billedet ikke kan hentes', () => {
    for (const reason of [null, 'test'] as const) {
      const mail = giftMail({ ...gift, issueReason: reason });
      expect(mail.html).not.toContain('alt="Storvify"');
    }
  });
});
