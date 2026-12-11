import { describe, expect, it } from 'vitest';
import { contactStatusOf } from './support';

describe('contactStatusOf', () => {
  it('viser en besvaret sag, der er sat tilbage til ulæst, som ny', () => {
    expect(
      contactStatusOf({ closedAt: null, readAt: null, handledAt: '2026-12-01T10:00:00.000Z' }),
    ).toBe('new');
  });
});
