// Kladder af skrevne svar i browserens localStorage, så teksten står der igen,
// når man skifter til tale og tilbage, eller forlader interviewet og kommer
// igen. Samme regler som lydkladderne (lib/answer-draft.ts): højst én pr.
// bruger, bog og emne, eller pr. spørgsmål, når nøglen har et (#114: ellers
// følger teksten med til næste spørgsmål), de forlader aldrig enheden, og de slettes, når svaret
// er gemt, ved logud og skift af bruger, og når de er ældre end MAX_AGE_DAYS.
//
// Kan lageret ikke bruges (fx privat vindue eller fuld disk), skrives der som
// før, bare uden kladde: alle fejl her sluges.

import type { DraftKey } from './answer-draft';

const PREFIX = 'storvify-text-draft:';
const MAX_AGE_DAYS = 7;

// question: spørgsmålets id (Ask.id), når kladden hører til ét spørgsmål.
export type TextDraftKey = DraftKey & { question?: string };

type Row = TextDraftKey & { text: string; updatedAt: number };

function storageKey({ userId, bookId, topicKey, question }: TextDraftKey) {
  return PREFIX + JSON.stringify(question ? [userId, bookId, topicKey, question] : [userId, bookId, topicKey]);
}

function expired(row: Row) {
  return Date.now() - row.updatedAt > MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

/** Teksten til et emne, hvis der ligger en kladde, der ikke er for gammel. */
export function loadTextDraft(key: TextDraftKey): string {
  try {
    const raw = localStorage.getItem(storageKey(key));
    if (!raw) return '';
    const row = JSON.parse(raw) as Row;
    if (expired(row)) {
      localStorage.removeItem(storageKey(key));
      return '';
    }
    return row.text;
  } catch {
    return '';
  }
}

/** Gemmer teksten. En tom tekst sletter kladden. */
export function saveTextDraft(key: TextDraftKey, text: string) {
  try {
    if (!text.trim()) localStorage.removeItem(storageKey(key));
    else
      localStorage.setItem(
        storageKey(key),
        JSON.stringify({ ...key, text, updatedAt: Date.now() } satisfies Row),
      );
  } catch {
    // Uden lager skrives der videre uden kladde.
  }
}

export function deleteTextDraft(key: TextDraftKey) {
  saveTextDraft(key, '');
}

/** Sletter alle kladder til et emne, også dem til de enkelte spørgsmål. */
export function deleteTopicTextDrafts({ userId, bookId, topicKey }: DraftKey) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(PREFIX)) continue;
      const row = JSON.parse(localStorage.getItem(key) ?? 'null') as Row | null;
      if (row?.userId === userId && row.bookId === bookId && row.topicKey === topicKey) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // Kan lageret ikke læses, er der heller ikke noget at slette.
  }
}

/**
 * Sletter kladder, der er for gamle eller tilhører en anden end den, der er
 * logget ind. Uden bruger (logget ud) slettes alle.
 */
export function pruneTextDrafts(userId: string | null) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(PREFIX)) continue;
      const row = JSON.parse(localStorage.getItem(key) ?? 'null') as Row | null;
      if (!row || row.userId !== userId || expired(row)) localStorage.removeItem(key);
    }
  } catch {
    // Kan lageret ikke læses, er der heller ikke noget at rydde.
  }
}
