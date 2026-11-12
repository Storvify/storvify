import { describe, expect, it } from 'vitest';
import { CreateGiftSchema, formatGiftCode, GiftCodeSchema, giftExpiresOn, giftSendsNow, isGiftSendTime } from './gift';

describe('gavekodens format og gyldighed', () => {
  it('læser en kode skrevet af fra kortet', () => {
    expect(GiftCodeSchema.parse(' abcd-efgh 2345 ')).toBe('ABCDEFGH2345');
  });

  it('viser koden i grupper af fire', () => {
    expect(formatGiftCode('ABCDEFGH2345')).toBe('ABCD-EFGH-2345');
  });

  it('udløber tre år efter betalingen, regnet i dansk tid', () => {
    expect(giftExpiresOn(new Date('2026-12-31T23:30:00Z'))).toBe('2030-01-01');
  });

  it('sender gavemails fra kl. 8 dansk tid', () => {
    expect(isGiftSendTime(new Date('2026-12-24T06:59:00Z'))).toBe(false); // 07:59 i København
    expect(isGiftSendTime(new Date('2026-12-24T07:00:00Z'))).toBe(true);
  });

  it('sender en gave til i dag med det samme, når klokken er over 8', () => {
    const at = (iso: string) => new Date(iso);
    expect(giftSendsNow('2026-12-24', at('2026-12-24T06:59:00Z'))).toBe(false); // 07:59
    expect(giftSendsNow('2026-12-24', at('2026-12-24T09:00:00Z'))).toBe(true);
    expect(giftSendsNow('2026-12-25', at('2026-12-24T09:00:00Z'))).toBe(false);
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
  });
});
