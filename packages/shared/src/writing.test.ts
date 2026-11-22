import { describe, expect, it } from 'vitest';
import { checkChapter, stripNotes, usableRevisions } from './writing';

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

  // Med meget korte svar skrev modellen noter til forfatteren i kapitel 1, og
  // de blev vist og læst op på smagsprøven (#99).
  it('fanger en note til forfatteren i klammer', () => {
    const issues = checkChapter({
      ...base,
      paragraphs: [
        p(
          'Min mor Karen syede om aftenen. [her mangler svar fra fortælleren: hvad kunne du se og høre?]',
        ),
      ],
    });
    expect(issues.filter((i) => i.kind === 'note')).toEqual([
      {
        kind: 'note',
        paragraphId: 'p1',
        detail: '[her mangler svar fra fortælleren: hvad kunne du se og høre?]',
      },
    ]);
  });

  // En note, der overlever rettelserne, må ikke nå smagsprøven (#99).
  it('fjerner noter, der står tilbage, og afsnit der kun var en note', () => {
    expect(
      stripNotes([
        { id: 'p1', text: 'Der var engang en stor kage. [Her mangler svar fra Inge: hvor var du?]', factIds: ['F2'] },
        { id: 'p2', text: '[Her mangler svar fra Inge: hvad skete der lige før?]', factIds: [] },
        { id: 'p3', text: 'Min mor var der.', factIds: ['F1'] },
      ]),
    ).toEqual([
      { id: 'p1', text: 'Der var engang en stor kage.', factIds: ['F2'] },
      { id: 'p3', text: 'Min mor var der.', factIds: ['F1'] },
    ]);
  });
});

// Helhedslæsningen svarede med tom tekst for at slette en gentagelse, og de
// tomme afsnit blev gemt i bogen (eval 15. nov. 2026).
describe('rettelser af afsnit', () => {
  it('en rettelse uden tekst tæller ikke, så afsnittet ikke bliver tømt', () => {
    const revised = [
      { id: 'c1p1', text: 'Jeg kom i lære i 1964.' },
      { id: 'c1p2', text: '' },
      { id: 'c1p3', text: '  \n' },
      { id: 'c9p9', text: 'Et afsnit, der ikke må rettes.' },
    ];
    const used = usableRevisions(revised, new Set(['c1p1', 'c1p2', 'c1p3']));
    expect(used.map((r) => r.id)).toEqual(['c1p1']);
  });
});
