// Kladder af skrevne svar i interviewet, så teksten står der igen, når man
// skifter til tale og tilbage, eller forlader interviewet og kommer igen.
// Appens udgave af webbens lib/text-draft.ts med samme regler
// (docs/RETENTION.md): højst én pr. bruger, bog, emne og spørgsmål, de
// forlader aldrig enheden, og de slettes, når svaret er gemt, når feltet
// tømmes, når emnet springes over, ved logud og skift af bruger, og når de er
// ældre end MAX_AGE_DAYS. Alle fejl sluges; uden lager skrives der som før.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { DraftKey } from '../recording';
import { supabase } from '../../lib/supabase';

const PREFIX = 'storvify-text-draft:';
const MAX_AGE_DAYS = 7;

// question: spørgsmålets id (Ask.id).
export type TextDraftKey = DraftKey & { question: string };

type Row = TextDraftKey & { text: string; updatedAt: number };

const storageKey = ({ userId, bookId, topicKey, question }: TextDraftKey) =>
  PREFIX + JSON.stringify([userId, bookId, topicKey, question]);
const expired = (row: Row) => Date.now() - row.updatedAt > MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

/** Teksten til et spørgsmål, hvis der ligger en kladde, der ikke er for gammel. */
export async function loadTextDraft(key: TextDraftKey): Promise<string> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(key));
    if (!raw) return '';
    const row = JSON.parse(raw) as Row;
    if (!expired(row)) return row.text;
    await AsyncStorage.removeItem(storageKey(key));
  } catch {
    // Uden lager er der ingen kladde.
  }
  return '';
}

/** Gemmer teksten. En tom tekst sletter kladden. */
export function saveTextDraft(key: TextDraftKey, text: string) {
  const write = text.trim()
    ? AsyncStorage.setItem(storageKey(key), JSON.stringify({ ...key, text, updatedAt: Date.now() } satisfies Row))
    : AsyncStorage.removeItem(storageKey(key));
  void write.catch(() => undefined);
}

export function deleteTextDraft(key: TextDraftKey) {
  saveTextDraft(key, '');
}

// Kladderne, der passer på filteret, ud fra deres rækker.
async function removeWhere(match: (row: Row | null) => boolean) {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX));
    const rows = await AsyncStorage.multiGet(keys);
    const gone = rows.filter(([, raw]) => match(raw ? (JSON.parse(raw) as Row) : null)).map(([key]) => key);
    if (gone.length > 0) await AsyncStorage.multiRemove(gone);
  } catch {
    // Kan lageret ikke læses, er der heller ikke noget at slette.
  }
}

/** Sletter alle kladder til et emne, når emnet springes over. */
export function deleteTopicTextDrafts({ userId, bookId, topicKey }: DraftKey) {
  void removeWhere((row) => row?.userId === userId && row.bookId === bookId && row.topicKey === topicKey);
}

// Ved opstart, logud og skift af bruger ryddes de andres og de gamle. Uden
// bruger (logget ud) slettes alle, så en delt enhed ikke gemmer en andens tekst.
supabase.auth.onAuthStateChange((_event, session) => {
  const userId = session?.user.id ?? null;
  void removeWhere((row) => !row || row.userId !== userId || expired(row));
});
