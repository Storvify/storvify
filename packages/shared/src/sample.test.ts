import { describe, expect, it } from 'vitest';
import { TEASER_MAX_CHARS, teaserText, textAfterTeaser } from './sample';

describe('teaserText', () => {
  it('skærer ved den sidste hele sætning inden for loftet', () => {
    const sentence = 'Jeg kom i lære i bageriet i Fjordgade, og der lugtede af kardemomme. ';
    const text = teaserText([{ text: sentence.repeat(20) }]);
    expect(text.length).toBeLessThanOrEqual(TEASER_MAX_CHARS);
    expect(text.endsWith('kardemomme.')).toBe(true);
  });
});

describe('textAfterTeaser', () => {
  it('giver resten af kapitlet, så teaser og rest tilsammen er hele teksten', () => {
    const paragraphs = [
      { text: 'Jeg kom i lære i bageriet i Fjordgade, og der lugtede af kardemomme. '.repeat(12) },
      { text: 'Om søndagen cyklede vi til stranden.' },
    ];
    const words = (text: string) => text.split(/\s+/).filter(Boolean);
    expect([...words(teaserText(paragraphs)), ...words(textAfterTeaser(paragraphs))]).toEqual(
      words(paragraphs.map((p) => p.text).join(' ')),
    );
  });
});
