import { describe, expect, it } from 'vitest';
import { isExistingAccount } from './auth';

describe('isExistingAccount', () => {
  it('kender svaret på signup med en mail, der allerede har en konto', () => {
    expect(isExistingAccount({ identities: [] })).toBe(true);
    expect(isExistingAccount({ identities: [{ provider: 'email' }] })).toBe(false);
  });
});
