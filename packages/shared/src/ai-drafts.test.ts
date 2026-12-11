import { describe, expect, it } from 'vitest';
import { suggestSlot } from './ai-drafts';

describe('næste ledige tidsrum', () => {
  it('springer passerede og optagne tidsrum over og går videre til næste dag', () => {
    const now = { day: '2026-12-07', time: '10:00' };
    // Morgenen er passeret; aftenen er ledig.
    expect(suggestSlot('2026-12-07', now, [])).toEqual({ day: '2026-12-07', time: '20:00' });
    // Aftenen er optaget, så næste morgen.
    expect(suggestSlot('2026-12-07', now, [{ day: '2026-12-07', time: '20:15' }])).toEqual({
      day: '2026-12-08',
      time: '06:30',
    });
  });
});
