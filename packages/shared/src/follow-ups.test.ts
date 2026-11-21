import { describe, expect, it } from 'vitest';
import { answeredQuestions, followUpOrder, passesFollowUpCheck } from './follow-ups';

describe('runde 2 i interviewet', () => {
  it('emnet med mindst fortalt kommer først, og lige meget beholder bogens rækkefølge', () => {
    const order = followUpOrder([
      { key: 'barndom', minutes: 6 },
      { key: 'arbejde', minutes: 1 },
      { key: 'hjem', minutes: 6 },
      { key: 'rejser', minutes: 3 },
    ]);
    expect(order).toEqual(['arbejde', 'rejser', 'barndom', 'hjem']);
  });
});

describe('Jevs tjek af et opfølgende spørgsmål', () => {
  it('spørgsmålet vises kun, når det hverken er fortalt i forvejen eller går ud fra noget', () => {
    expect(passesFollowUpCheck({ told: 0.1, assumes: 0.5, hard: 0.2 })).toBe(true);
    expect(passesFollowUpCheck({ told: 0.9, assumes: 0.1, hard: 0.2 })).toBe(false);
    expect(passesFollowUpCheck({ told: 0.1, assumes: 0.9, hard: 0.2 })).toBe(false);
    expect(passesFollowUpCheck({ told: 0.1, assumes: 0.5, hard: 0.8 })).toBe(false);
    // Grænser rettet i admin (#104) gælder i stedet for kodens.
    expect(passesFollowUpCheck({ told: 0.1, assumes: 0.5, hard: 0.8 }, { told: 0.6, assumes: 0.8, hard: 0.9 })).toBe(true);
  });
});

describe('tre spørgsmål pr. emne', () => {
  it('hvert spørgsmål tæller én gang, et tømt svar tæller ikke, og højst tre', () => {
    const main = (text: string | null) => ({ text, question: null });
    const follow = (question: string, text: string | null = 'svar') => ({ text, question });
    expect(answeredQuestions([])).toBe(0);
    expect(answeredQuestions([main('a'), main('b')])).toBe(1);
    expect(answeredQuestions([main(''), follow('Hvem?', '')])).toBe(0);
    expect(answeredQuestions([main(null), follow('Hvem?')])).toBe(2);
    expect(answeredQuestions([main('a'), follow('Hvem?'), follow('Hvor?'), follow('Hvad?')])).toBe(3);
  });
});
