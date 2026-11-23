import { describe, expect, it } from 'vitest';
import { orderMail, type OrderForMail } from './order-mail';

const API = 'https://api.storvify.com';

const ORDER: OrderForMail = {
  locale: 'da',
  name: 'Inge',
  title: 'Bageriet',
  number: 1042,
  pages: 15,
  amount: 27800,
  currency: 'dkk',
  withdrawalWaivedAt: new Date('2026-11-23T14:05:00Z'),
  url: 'https://my.storvify.com/books/b1',
};

describe('orderMail', () => {
  // Forbrugeraftaleloven kræver, at afkaldet bekræftes på et varigt medium.
  it('bekræfter afkaldet på fortrydelsesretten med tidspunktet, kun når det er givet', () => {
    expect(orderMail(ORDER, API).text).toContain('Den 23. november 2026 kl. 15.05 bad du os gå i gang');
    expect(orderMail({ ...ORDER, withdrawalWaivedAt: null }, API).text).not.toContain('Fortrydelsesret');
  });
});
