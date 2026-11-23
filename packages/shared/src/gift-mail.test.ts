import { describe, expect, it } from 'vitest';
import { giftMail, MAIL_LOGOS, type GiftForMail } from './gift-mail';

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
    const mail = giftMail(gift, APP, API);
    expect(mail.html).toContain('22. november 2029');
    expect(mail.text).toContain('22. november 2029');
  });

  it('siger ikke "via Storvify" om et gavekort, vi selv har udstedt', () => {
    const mail = giftMail(
      { ...gift, fromName: 'Storvify', issueReason: 'compensation' },
      APP,
      API,
    );
    expect(mail.html).toContain('fordi Storvify har givet dig en gave');
    expect(mail.html).not.toContain('via Storvify');
  });

  it('sender testmailen, ikke gavekortet, til en testbruger', () => {
    const mail = giftMail(
      { ...gift, fromName: 'Storvify', issueReason: 'test' },
      APP,
      API,
    );
    expect(mail.subject).toBe('Tak fordi du vil teste Storvify');
    expect(mail.html).toContain('ABCD-EFGH-JKLM');
    expect(mail.html).not.toContain('Gavebevis');
  });

  it("henter logoerne fra api'en, som ikke står bag Cloudflare Access", () => {
    const mail = giftMail(gift, APP, API);
    expect(mail.html).toContain(`${API}/assets/${MAIL_LOGOS.color}`);
    expect(mail.html).toContain(`${API}/assets/${MAIL_LOGOS.cream}`);
    expect(mail.html).not.toContain(`${APP}/assets`);
  });
});
