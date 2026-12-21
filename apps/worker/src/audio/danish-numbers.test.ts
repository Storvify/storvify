import { describe, expect, it } from 'vitest';
import { normalizeNumbers } from './danish-numbers';

const spoken = (text: string) => normalizeNumbers(text).spoken;

describe('tal til danske ord', () => {
  it('læser årstal som hundreder og tal fra 2000 som tusinder', () => {
    expect(spoken('Jeg blev født i 1962.')).toBe('Jeg blev født i nitten hundrede og toogtres.');
    expect(spoken('1900 og 1905')).toBe('nitten hundrede og nitten hundrede og fem');
    expect(spoken('i 2005')).toBe('i to tusind og fem');
  });

  it('læser datoer og almindelige tal', () => {
    expect(spoken('Den 1. maj 1962 fik vi 3 børn')).toBe(
      'Den første maj nitten hundrede og toogtres fik vi tre børn',
    );
    expect(spoken('Den 22. juni og den 30. juli')).toBe('Den toogtyvende juni og den tredivte juli');
    expect(spoken('Vi var 125 og betalte 1500 kr')).toBe(
      'Vi var hundrede og femogtyve og betalte femten hundrede kr',
    );
  });

  it('lader tal, der hører sammen med andet, være', () => {
    const text = 'Kl. 10:30 var det 3,5 grader, 50% og 12.30 i 70’erne. Han var 1 og 007.';
    expect(spoken(text)).toBe(text);
  });

  it('flytter tiderne tilbage, så et tal stadig dækker hele det udtalte stykke', () => {
    const text = 'I 1962 kom hun';
    const { spoken: said, spokenIndex } = normalizeNumbers(text);
    const from = text.indexOf('1962');
    const to = from + '1962'.length - 1;
    expect(said.slice(spokenIndex.first[from], spokenIndex.last[to]! + 1)).toBe('nitten hundrede og toogtres');
    // Tegnet efter tallet ligger lige efter de udskrevne ord, og teksten før er uændret.
    expect(spokenIndex.first[to + 1]).toBe(spokenIndex.last[to]! + 1);
    expect(spokenIndex.first[0]).toBe(0);
    expect(spokenIndex.first).toHaveLength(text.length);
  });
});
