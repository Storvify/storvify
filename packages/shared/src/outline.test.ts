import { describe, expect, it } from 'vitest';
import { unplacedFacts } from './outline';

describe('dækning i en disposition', () => {
  const facts = [
    { id: 'a', kind: 'event' as const },
    { id: 'b', kind: 'quote' as const },
    { id: 'c', kind: 'person' as const },
  ];

  it('kræver, at alle begivenheder og citater har et kapitel, men ikke personer', () => {
    const proposal = { chapters: [{ title: 'Et', summary: '', factIds: ['a'] }] };
    expect(unplacedFacts(proposal, facts).map((fact) => fact.id)).toEqual(['b']);
  });
});
