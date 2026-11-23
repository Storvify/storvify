import { describe, expect, it } from 'vitest';
import { CreateGiftSchema, formatGiftCode, GiftCodeSchema, giftExpiresOn, giftSendsNow } from './gift';

describe('gavekodens format og gyldighed', () => {
  it('læser en kode skrevet af fra kortet', () => {
    expect(GiftCodeSchema.parse(' abcd-efgh 2345 ')).toBe('ABCDEFGH2345');
  });

  it('viser koden i grupper af fire', () => {
    expect(formatGiftCode('ABCDEFGH2345')).toBe('ABCD-EFGH-2345');
  });

  it('udløber tre år efter betalingen, regnet i dansk tid', () => {
    expect(giftExpiresOn(new Date('2026-12-31T23:30:00Z'), null)).toBe('2030-01-01');
  });

  it('udløber tre måneder efter udstedelsen, når det er et testgavekort', () => {
    expect(giftExpiresOn(new Date('2026-11-23T10:00:00Z'), 'test')).toBe('2027-02-23');
    // 30. november plus tre måneder er sidste dag i februar.
    expect(giftExpiresOn(new Date('2026-11-30T10:00:00Z'), 'test')).toBe('2027-02-28');
  });

  it('sender en gave, når den valgte dato og det valgte klokkeslæt er nået i dansk tid', () => {
    const at = (iso: string) => new Date(iso);
    expect(giftSendsNow('2026-12-24', '12:00', at('2026-12-24T10:59:00Z'))).toBe(false); // 11:59 i København
    expect(giftSendsNow('2026-12-24', '12:00', at('2026-12-24T11:00:00Z'))).toBe(true);
    // En dag, der er gået, venter ikke på klokkeslættet.
    expect(giftSendsNow('2026-12-23', '23:00', at('2026-12-24T00:30:00Z'))).toBe(true);
    expect(giftSendsNow('2026-12-25', '00:00', at('2026-12-24T22:00:00Z'))).toBe(false); // 23:00 dagen før
  });

  it('kræver modtagerens mail, når gaven sendes på mail', () => {
    const base = {
      recipientName: 'Karen',
      fromName: 'Mette',
      message: null,
      deliverOn: '2026-12-24',
      copyToBuyer: false,
    };
    expect(CreateGiftSchema.safeParse({ ...base, delivery: 'email', recipientEmail: null }).success).toBe(false);
    expect(CreateGiftSchema.safeParse({ ...base, delivery: 'print', recipientEmail: null }).success).toBe(true);
  });
});

describe('gamle app-versioner', () => {
  it('kan stadig købe en gave på mail uden de nye felter', () => {
    const old = { recipientName: 'Karen', recipientEmail: 'k@example.com', fromName: 'Mette', message: null, deliverOn: '2026-12-24' };
    const parsed = CreateGiftSchema.parse(old);
    expect(parsed.delivery).toBe('email');
    expect(parsed.copyToBuyer).toBe(false);
    expect(parsed.deliverTime).toBe('08:00');
  });
});
