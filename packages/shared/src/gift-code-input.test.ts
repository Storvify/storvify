import { describe, expect, it } from 'vitest';
import { typeGiftCode } from './gift-code-input';

// Skriv `text` ét tegn ad gangen i et tomt felt, som en bruger ville.
function typeAll(text: string) {
  let field = { value: '', caret: 0 };
  for (const char of text) {
    const next = field.value.slice(0, field.caret) + char + field.value.slice(field.caret);
    field = typeGiftCode(field.value, next, field.caret + 1);
  }
  return field;
}

describe('feltet til gavekoden', () => {
  it('sætter en bindestreg, så snart fire tegn er skrevet', () => {
    expect(typeAll('abcd')).toEqual({ value: 'ABCD-', caret: 5 });
    expect(typeAll('abcdefgh')).toEqual({ value: 'ABCD-EFGH-', caret: 10 });
    expect(typeAll('abcdefgh2345')).toEqual({ value: 'ABCD-EFGH-2345', caret: 14 });
  });

  it('retter en indsat kode til og stopper ved tolv tegn', () => {
    const pasted = ' abcd efgh-2345 67 ';
    expect(typeGiftCode('', pasted, pasted.length).value).toBe('ABCD-EFGH-2345');
  });

  it('sletter tegnet før en bindestreg, når man sletter bindestregen', () => {
    expect(typeGiftCode('ABCD-', 'ABCD', 4)).toEqual({ value: 'ABC', caret: 3 });
    expect(typeGiftCode('ABCD-EFGH', 'ABCDEFGH', 4)).toEqual({ value: 'ABCE-FGH', caret: 3 });
  });
});
