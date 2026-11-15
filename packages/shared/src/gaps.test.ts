import { describe, expect, it } from 'vitest';
import { largestGaps } from './gaps';

describe('hullerne i Fortæl frit', () => {
  it('tager kun punkter uden en konkret episode, de største huller først', () => {
    const points = [
      { name: 'Aarhus', probability: 0.9 },
      { name: 'Farfar', probability: 0.4 },
      { name: 'Skoletiden', probability: 0.1 },
    ];
    expect(largestGaps(points).map((p) => p.name)).toEqual(['Skoletiden', 'Farfar']);
  });

  it('giver højst fem spørgsmål', () => {
    const points = Array.from({ length: 8 }, (_, i) => ({ probability: i / 100 }));
    expect(largestGaps(points)).toHaveLength(5);
  });
});
