import { QUESTION_VARIABLES, questionVariables, type Question } from '@storvify/shared';

// Råd til den, der skriver et spørgsmål, ud fra reglerne i "Hvad gør et
// spørgsmål godt" (Notion-siden "Spørgsmål og interview"). De er kun hints;
// api'en afviser kun ukendte variabler og for korte tekster.

export type Hint =
  | { kind: 'unknownVariable'; names: string[] }
  | { kind: 'duplicate'; question: Question }
  | { kind: 'similar'; question: Question }
  | { kind: 'double' }
  | { kind: 'why' };

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}{}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

// Andel fælles ord (Jaccard). 0,7 fanger omformuleringer uden at ramme
// spørgsmål, der blot deler "hvad" og "du".
function similarity(a: string[], b: string[]) {
  const setA = new Set(a);
  const setB = new Set(b);
  const shared = [...setA].filter((word) => setB.has(word)).length;
  return shared / (setA.size + setB.size - shared || 1);
}

export function questionHints(text: string, bank: Question[], editingId?: string): Hint[] {
  const hints: Hint[] = [];
  const unknown = questionVariables(text).filter(
    (name) => !(QUESTION_VARIABLES as readonly string[]).includes(name),
  );
  if (unknown.length) hints.push({ kind: 'unknownVariable', names: unknown });

  const own = words(text);
  if (own.length >= 3) {
    const others = bank.filter((question) => question.id !== editingId && !question.archivedAt);
    const same = others.find((question) => words(question.text).join(' ') === own.join(' '));
    if (same) hints.push({ kind: 'duplicate', question: same });
    else {
      const close = others
        .map((question) => ({ question, score: similarity(own, words(question.text)) }))
        .filter(({ score }) => score >= 0.7)
        .sort((a, b) => b.score - a.score)[0];
      if (close) hints.push({ kind: 'similar', question: close.question });
    }
  }

  // To spørgsmålstegn betyder næsten altid to spørgsmål. Notions egne
  // eksempler som "Hvad var din mor god til? Og din far?" får også hintet.
  if ((text.match(/\?/g) ?? []).length > 1) hints.push({ kind: 'double' });
  if (/\bhvorfor\b/i.test(text)) hints.push({ kind: 'why' });
  return hints;
}

/** Eksempelværdier til forhåndsvisningen. */
export const SAMPLE_VALUES: Record<string, string> = {
  navn: 'Inge',
  sted: 'Skagen',
  modtager: 'Emma',
  år: '1962',
};
