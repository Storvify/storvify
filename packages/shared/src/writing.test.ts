import { describe, expect, it } from 'vitest';
import { checkChapter } from './writing';

const base = {
  targetWords: 20,
  knownText: 'Vi flyttede til Aarhus i 1962. Min mor Karen syede.',
  sources: ['Min mor sagde altid: man skal ikke klage over vejret.'],
  requiredFactIds: [],
  banned: ['—'],
};
const p = (text: string) => ({ id: 'p1', text, factIds: [] });
const kinds = (text: string) => checkChapter({ ...base, paragraphs: [p(text)] }).map((i) => i.kind);

describe('kodetjek af et kapitel', () => {
  it('godtager navne og årstal fra fakta og citater fra svarene', () => {
    expect(
      kinds(
        'Vi kom til Aarhus i 1962, og min mor Karen sagde altid "man skal ikke klage over vejret" når det regnede om morgenen.',
      ),
    ).toEqual([]);
  });

  it('fanger et navn og et årstal, der ikke findes, og et opdigtet citat', () => {
    expect(
      kinds(
        'Vi kom til Odense i 1964, og min mor sagde "livet er en lang rejse mod lyset" når det regnede om aftenen.',
      ),
    ).toEqual(['unknown_name', 'unknown_year', 'quote_not_found']);
  });

  it('fanger forbudte tegn og forkert længde', () => {
    expect(kinds('Det regnede — igen.')).toEqual(['length', 'banned']);
  });
});
