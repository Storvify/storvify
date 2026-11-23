import { describe, expect, it } from 'vitest';
import { giftMail, type GiftForMail } from './gift-mail';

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
    const mail = giftMail(gift, 'https://my.storvify.com');
    expect(mail.html).toContain('22. november 2029');
    expect(mail.text).toContain('22. november 2029');
  });

  it('siger ikke "via Storvify" om et gavekort, vi selv har udstedt', () => {
    const mail = giftMail(
      { ...gift, fromName: 'Storvify', issueReason: 'compensation' },
      'https://my.storvify.com',
    );
    expect(mail.html).toContain('fordi Storvify har givet dig en gave');
    expect(mail.html).not.toContain('via Storvify');
  });

  it('sender testmailen, ikke gavekortet, til en testbruger', () => {
    const mail = giftMail(
      { ...gift, fromName: 'Storvify', issueReason: 'test' },
      'https://my.storvify.com',
    );
    expect(mail.subject).toBe('Tak fordi du vil teste Storvify');
    expect(mail.html).toContain('ABCD-EFGH-JKLM');
    expect(mail.html).not.toContain('Gavebevis');
  });
});
