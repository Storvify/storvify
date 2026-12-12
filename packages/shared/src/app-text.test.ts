import { describe, expect, it } from 'vitest';
import { translate } from './app-text';

describe('translate', () => {
  it('sætter variabler ind og giver en tom streng for en, der mangler', () => {
    expect(translate('da', 'library.greeting', { name: 'Karen' })).toBe('Hej Karen');
    expect(translate('da', 'library.greeting')).toBe('Hej ');
  });
});
