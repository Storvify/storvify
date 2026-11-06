import { describe, expect, it } from 'vitest';
import { quoteInSource } from './facts';

describe('citat i svaret', () => {
  const source = 'Øh, vi flyttede til Aarhus i 1962. Min mor, Karen, var syerske.';

  it('findes trods forskel i tegnsætning og store bogstaver', () => {
    expect(quoteInSource('min mor Karen var syerske', source)).toBe(true);
  });

  it("findes ikke, når AI'en har ændret et årstal", () => {
    expect(quoteInSource('vi flyttede til Aarhus i 1963', source)).toBe(false);
  });
});
