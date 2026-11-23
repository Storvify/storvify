import { describe, expect, it } from 'vitest';
import { factYear, inDoubt, quoteInSource } from './facts';

describe('citat i svaret', () => {
  const source = 'Øh, vi flyttede til Aarhus i 1962. Min mor, Karen, var syerske.';

  it('findes trods forskel i tegnsætning og store bogstaver', () => {
    expect(quoteInSource('min mor Karen var syerske', source)).toBe(true);
  });

  it("findes ikke, når AI'en har ændret et årstal", () => {
    expect(quoteInSource('vi flyttede til Aarhus i 1963', source)).toBe(false);
  });
});

describe('tvivl på fakta-siden', () => {
  const fact = { kind: 'time' as const, supported: true, edited: false, alternatives: [] };
  const other = { value: '1993', quote: 'sommeren 93', topicKey: null };

  it('to forskellige svar skal afgøres, til brugeren har valgt', () => {
    expect(inDoubt({ ...fact, alternatives: [other] })).toBe(true);
    expect(inDoubt({ ...fact, alternatives: [other], edited: true })).toBe(false);
  });

  it('en begivenhed vises ikke, så den holder aldrig godkendelsen tilbage', () => {
    expect(inDoubt({ ...fact, kind: 'event', supported: false })).toBe(false);
  });
});

describe('årstal til tidslinjen', () => {
  it('findes inde i teksten', () => {
    expect(factYear('Foråret 1994')).toBe(1994);
    expect(factYear('Som barn')).toBe(null);
  });
});
