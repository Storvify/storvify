import { describe, expect, it } from 'vitest';
import { pickConcepts } from './concepts';

describe('valg af koncepter', () => {
  it('giver kampagnerne op til halvdelen af ugen, også når andre koncepter scorer højere', () => {
    const scored = [
      { concept: { id: 'a', campaignId: '' }, score: 0.9 },
      { concept: { id: 'b', campaignId: '' }, score: 0.8 },
      { concept: { id: 'c', campaignId: '' }, score: 0.7 },
      { concept: { id: 'k1', campaignId: 'jul' }, score: 0.3 },
      { concept: { id: 'k2', campaignId: 'jul' }, score: 0.2 },
      { concept: { id: 'k3', campaignId: 'jul' }, score: 0.1 },
    ];
    expect(pickConcepts(scored, 4).map((c) => c.id)).toEqual(['a', 'b', 'k1', 'k2']);
  });
});
