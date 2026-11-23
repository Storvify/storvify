import { describe, expect, it } from 'vitest';
import { TEASER_MAX_CHARS, teaserText } from './sample';

describe('teaserText', () => {
  it('skærer ved den sidste hele sætning inden for loftet', () => {
    const sentence = 'Jeg kom i lære i bageriet i Fjordgade, og der lugtede af kardemomme. ';
    const text = teaserText([{ text: sentence.repeat(20) }]);
    expect(text.length).toBeLessThanOrEqual(TEASER_MAX_CHARS);
    expect(text.endsWith('kardemomme.')).toBe(true);
  });
});
