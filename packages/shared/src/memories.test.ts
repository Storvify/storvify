import { describe, expect, it } from 'vitest';
import { memoryMinutes } from './memories';

describe('taletid i Fortæl frit', () => {
  it('tæller ord, så pauser ikke tæller med', () => {
    const words = Array.from({ length: 130 }, () => 'ord').join(' ');
    expect(memoryMinutes({ content: words, durationMs: 5 * 60_000 })).toBe(1);
  });

  it('tæller lydens længde, indtil den er transskriberet', () => {
    expect(memoryMinutes({ content: null, durationMs: 3 * 60_000 })).toBe(3);
  });
});
