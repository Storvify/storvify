import { describe, expect, it } from 'vitest';
import { choosePrompt, PROMPT_MIN_SHOWN } from './prompt-choice';

const options = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
const tested = (minutes: Record<string, number>) =>
  new Map(
    Object.entries(minutes).map(([key, m]) => [key, { shown: PROMPT_MIN_SHOWN, minutes: m }]),
  );

describe('valg af formulering', () => {
  it('en formulering, der er vist for få gange, bliver prøvet først', () => {
    const stats = tested({ a: 50, b: 10 });
    expect(choosePrompt(options, stats, () => 0.99).key).toBe('c');
  });

  it('den med flest fortalte minutter pr. bog vælges som regel', () => {
    const stats = tested({ a: 10, b: 50, c: 20 });
    expect(choosePrompt(options, stats, () => 0.99).key).toBe('b');
  });

  it('en gang imellem vælges en af de andre', () => {
    const stats = tested({ a: 10, b: 50, c: 20 });
    expect(choosePrompt(options, stats, () => 0).key).toBe('a');
  });
});
