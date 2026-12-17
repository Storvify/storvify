// Optagelser på enheden: kladder af svar, der ikke er gemt, og dele af en lang
// optagelse, der venter på at blive sendt. Appens svar på webbens
// answer-draft.ts, med de samme regler (docs/RETENTION.md):
//
// - Lyden ligger som filer i appens dokumentmappe, som systemet ikke rydder op
//   i, og en oversigt ligger i AsyncStorage. En kladde sendes ingen steder hen;
//   api'en får først lyden, når brugeren gemmer svaret, eller når en del sendes.
// - Højst én kladde pr. bruger, bog og emne (en ny optagelse erstatter den
//   gamle). En kladde slettes, når svaret er gemt eller kasseret, ved logud og
//   skift af bruger, og når den er ældre end MAX_AGE_DAYS.
// - En optagelse, der ikke blev stoppet (appen blev lukket af systemet midt i
//   den), kan ikke afspilles, fordi m4a-filen først gøres færdig ved stop. Den
//   slettes, når appen starter igen.
// - En optagelse uden kladde (stemmeprøven, ønsker og diktering) ligger i cachen. Blev
//   appen lukket, før den blev slettet, slettes den også, når appen starter igen.
//
// Alle fejl her sluges, så lageret aldrig stopper en optagelse.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SaveAudioAnswer } from '@storvify/shared';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { supabase } from '../../lib/supabase';

const INDEX_KEY = 'storvify-recordings';
const MAX_AGE_DAYS = 7;

export type DraftKey = { userId: string; bookId: string; topicKey: string };
// Det, en del gemmes med, ud over lyden og længden.
export type PartInput = Omit<SaveAudioAnswer, 'durationMs'>;
/** En færdig optagelse på enheden. id er også filens navn. */
export type Draft = { id: string; uri: string; durationMs: number };
export type Part = { id: string; draft: Draft; input: PartInput };

type Row = DraftKey & {
  id: string;
  // Filen i forhold til dokumentmappen, som kan flytte sig ved en opdatering
  // på iOS. En fil uden for den (en optagelse uden kladde) står med hele stien.
  path: string;
  durationMs: number;
  updatedAt: number;
  // Optages stadig: filen er ikke færdig.
  recording?: true;
  // Kun på en del, der venter på at blive sendt.
  part?: PartInput;
};

const documentUri = () => Paths.document.uri.replace(/\/?$/, '/');
const toPath = (uri: string) => (uri.startsWith(documentUri()) ? uri.slice(documentUri().length) : uri);
const toUri = (path: string) => (path.includes('://') ? path : documentUri() + path);
const expired = (row: Row) => Date.now() - row.updatedAt > MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
const draftOf = (row: Row): Draft => ({ id: row.id, uri: toUri(row.path), durationMs: row.durationMs });

function deleteFile(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Filen er allerede væk, eller den kan ikke slettes; den bliver ikke vist igen.
  }
}

async function read(): Promise<Row[]> {
  try {
    const raw = await AsyncStorage.getItem(INDEX_KEY);
    return raw ? (JSON.parse(raw) as Row[]) : [];
  } catch {
    return [];
  }
}

// Ændringer af oversigten køres én ad gangen, så to samtidige ikke overskriver hinanden.
let queue: Promise<unknown> = Promise.resolve();
function change<T>(edit: (rows: Row[]) => { rows: Row[]; result: T; removed?: Row[] }): Promise<T | null> {
  const run = queue.then(async () => {
    try {
      const { rows, result, removed = [] } = edit(await read());
      await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(rows));
      // Filerne slettes først, når oversigten ikke længere peger på dem.
      for (const row of removed) deleteFile(toUri(row.path));
      return result;
    } catch {
      return null;
    }
  });
  queue = run;
  return run;
}

const sameKey = (row: Row, key: DraftKey) =>
  row.userId === key.userId && row.bookId === key.bookId && row.topicKey === key.topicKey;

/**
 * Skriver en optagelse, der går i gang, ind i oversigten, så filen ryddes op,
 * hvis appen lukkes midt i den. Erstatter en tidligere kladde til samme emne.
 */
export function beginDraft(key: DraftKey, id: string, uri: string) {
  return change((rows) => {
    const removed = rows.filter((row) => sameKey(row, key) && !row.part);
    const row: Row = { ...key, id, path: toPath(uri), durationMs: 0, updatedAt: Date.now(), recording: true };
    return { rows: [...rows.filter((r) => !removed.includes(r)), row], result: undefined, removed };
  });
}

/** Optagelsen er stoppet, og filen er færdig: nu er den en kladde, der kan hentes ind igen. */
export function finishDraft(id: string, durationMs: number) {
  return change((rows) => ({
    rows: rows.map((row) =>
      row.id === id ? { ...row, durationMs, updatedAt: Date.now(), recording: undefined } : row,
    ),
    result: undefined,
  }));
}

/** Lyden til et emne, hvis der ligger en kladde, der ikke er for gammel. */
export async function loadDraft(key: DraftKey): Promise<Draft | null> {
  const row = (await read()).find((r) => sameKey(r, key) && !r.part && !r.recording && !expired(r));
  if (!row || !new File(toUri(row.path)).exists) return null;
  return draftOf(row);
}

/** Emnet med den nyeste kladde i en bog, så interviewet kan åbne der. */
export async function latestDraftTopic(userId: string, bookId: string): Promise<string | null> {
  const latest = (await read())
    .filter((r) => r.userId === userId && r.bookId === bookId && !r.part && !r.recording && !expired(r))
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
  return latest?.topicKey ?? null;
}

export function deleteDraft(key: DraftKey) {
  return change((rows) => {
    const removed = rows.filter((row) => sameKey(row, key) && !row.part);
    return { rows: rows.filter((r) => !removed.includes(r)), result: undefined, removed };
  });
}

/** Sletter én optagelse (kladde eller del) og dens fil, også en optagelse uden kladde. */
export async function deleteRecording(draft: Pick<Draft, 'id' | 'uri'>) {
  await change((rows) => ({ rows: rows.filter((r) => r.id !== draft.id), result: undefined }));
  deleteFile(draft.uri);
}

/**
 * Lægger en færdig del til side, til den er sendt. Delens fil overtages, så
 * den ikke længere er emnets kladde. Svarer med dens id, eller null, hvis lageret fejler.
 */
export function savePart(key: DraftKey, draft: Draft, input: PartInput): Promise<string | null> {
  return change((rows) => {
    const row: Row = {
      ...key,
      id: draft.id,
      path: toPath(draft.uri),
      durationMs: draft.durationMs,
      updatedAt: Date.now(),
      part: input,
    };
    return { rows: [...rows.filter((r) => r.id !== draft.id), row], result: draft.id };
  });
}

/** Delene i en bog, der ikke er sendt endnu, de ældste først. */
export async function loadParts(userId: string, bookId: string): Promise<Part[]> {
  return (await read())
    .filter((r) => r.part && r.userId === userId && r.bookId === bookId && !expired(r))
    .filter((r) => new File(toUri(r.path)).exists)
    .sort((a, b) => a.updatedAt - b.updatedAt)
    .map((r) => ({ id: r.id, draft: draftOf(r), input: r.part as PartInput }));
}

export function deletePart(part: Part) {
  return deleteRecording(part.draft);
}

/**
 * Sletter optagelser, der er for gamle eller tilhører en anden end den, der er
 * logget ind. Uden bruger (logget ud) slettes alle, så en delt enhed ikke
 * gemmer en andens lyd.
 */
export function pruneRecordings(userId: string | null) {
  return change((rows) => {
    const removed = rows.filter((row) => row.userId !== userId || expired(row));
    return { rows: rows.filter((r) => !removed.includes(r)), result: undefined, removed };
  });
}

// Optagelser i cachen. expo-audio har sin egen mappe til dem, og navnet er det
// uuid, use-recorder giver filen, så andre filer ikke kommer med.
const RECORDING_NAME = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.m4a$/i;
function cachedRecordings(): File[] {
  try {
    const folder = new Directory(Paths.cache, Platform.OS === 'ios' ? 'ExpoAudio' : 'Audio');
    if (!folder.exists) return [];
    return folder.list().filter((item): item is File => item instanceof File && RECORDING_NAME.test(item.name));
  } catch {
    return [];
  }
}

// Når modulet indlæses, er appen lige startet, så intet optager: en optagelse,
// der stadig står som i gang, blev afbrudt og kan ikke bruges. Cachen læses med
// det samme, så en optagelse, der går i gang bagefter, ikke er på listen.
const leftovers = cachedRecordings();
void change((rows) => {
  // En del, der venter på at blive sendt, røres ikke, heller ikke i cachen.
  const kept = new Set(rows.map((row) => row.id));
  for (const file of leftovers) if (!kept.has(file.name.replace(/\.m4a$/i, ''))) deleteFile(file.uri);
  const removed = rows.filter((row) => row.recording);
  return { rows: rows.filter((r) => !r.recording), result: undefined, removed };
});

// Ved opstart, logud og skift af bruger ryddes de andres og de gamle.
supabase.auth.onAuthStateChange((_event, session) => {
  void pruneRecordings(session?.user.id ?? null);
});
