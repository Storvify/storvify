import { describe, expect, it } from 'vitest';
import { enoughForBook, memoryMinutes } from './memories';

describe('taletid i Fortæl frit', () => {
  it('tæller ord, så pauser ikke tæller med', () => {
    const words = Array.from({ length: 130 }, () => 'ord').join(' ');
    expect(memoryMinutes({ content: words, durationMs: 5 * 60_000 })).toBe(1);
  });

  it('tæller lydens længde, indtil den er transskriberet', () => {
    expect(memoryMinutes({ content: null, durationMs: 3 * 60_000 })).toBe(3);
  });
});

describe('nok til en guidet bog', () => {
  const topic = (minutes: number) => ({ told: minutes > 0, minutes });

  it('kræver 70 % af en fuld bog, ikke bare et svar under hvert emne', () => {
    expect(enoughForBook([topic(1), topic(1), topic(1)])).toBe(false);
    expect(enoughForBook([topic(4), topic(4), topic(3)])).toBe(true);
  });

  it('lader ikke ét langt emne dække over de andre', () => {
    expect(enoughForBook([topic(30), topic(1), topic(1)])).toBe(false);
  });

  it('kræver et svar under hvert emne', () => {
    expect(enoughForBook([topic(5), topic(5), topic(0)])).toBe(false);
  });
});
