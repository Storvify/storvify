// Kladder af optagede svar i browserens IndexedDB, så en optagelse overlever,
// at man forlader interviewet, lukker fanen, eller telefonen lukker browseren i
// baggrunden. Lyden skrives et sekund ad gangen, mens der optages, så højst det
// sidste sekund går tabt. Kladderne forlader aldrig enheden; api'en får først
// lyden, når brugeren gemmer svaret.
//
// Kladderne hober sig ikke op: der er højst én pr. bruger, bog og emne (en ny
// optagelse erstatter den gamle), og en kladde slettes, når svaret er gemt
// eller kasseret, når brugeren logger ud eller skifter, og når den er ældre end
// MAX_AGE_DAYS. Et svar er højst 10 minutter, dvs. et par MB pr. kladde.
//
// Kan lageret ikke bruges (fx fuld disk eller blokeret lager), optages der som
// før, bare uden kladde: alle fejl her sluges, så de aldrig stopper en optagelse.
//
// Taler man længere end et svar må være, gemmes optagelsen i dele (useRecorder
// med onPart). En færdig del ligger her som en del, til api'en har den, så den
// ikke går tabt, hvis den ikke kan sendes. Delene ryddes op som kladderne.

import type { SaveAudioAnswer } from '@storvify/shared';

const DB_NAME = 'storvify-drafts';
const DB_VERSION = 1;
// Én række pr. kladde med det, der skal til for at vise og gemme den.
const DRAFTS = 'drafts';
// Lyden pr. sekund, med nøglen [kladdens id, nummer].
const CHUNKS = 'chunks';
const MAX_AGE_DAYS = 7;

export type DraftKey = { userId: string; bookId: string; topicKey: string };
// Det, en del gemmes med, ud over lyden og længden.
export type PartInput = Omit<SaveAudioAnswer, 'durationMs'>;
type DraftRow = DraftKey & {
  id: string;
  mimeType: string;
  durationMs: number;
  updatedAt: number;
  // Kun på en del, der venter på at blive sendt.
  part?: PartInput;
};
export type Draft = { blob: Blob; durationMs: number };
export type Part = { id: string; draft: Draft; input: PartInput };

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(DRAFTS, { keyPath: 'id' });
      request.result.createObjectStore(CHUNKS);
    };
    request.onsuccess = () => {
      const db = request.result;
      // En nyere version i en anden fane skal kunne opgradere; næste kald åbner igen.
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      opening = null;
      reject(request.error);
    };
  });
  return opening;
}

// Kører et stykke arbejde i én transaktion og venter, til den er skrevet.
// Returnerer null, hvis lageret fejler.
async function transact<T>(
  mode: IDBTransactionMode,
  work: (drafts: IDBObjectStore, chunks: IDBObjectStore) => () => T,
): Promise<T | null> {
  try {
    const db = await open();
    const tx = db.transaction([DRAFTS, CHUNKS], mode);
    const result = work(tx.objectStore(DRAFTS), tx.objectStore(CHUNKS));
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
    return result();
  } catch {
    return null;
  }
}

function draftId({ userId, bookId, topicKey }: DraftKey) {
  return JSON.stringify([userId, bookId, topicKey]);
}

function chunksOf(id: string) {
  return IDBKeyRange.bound([id, 0], [id, Infinity]);
}

function remove(drafts: IDBObjectStore, chunks: IDBObjectStore, id: string) {
  drafts.delete(id);
  chunks.delete(chunksOf(id));
}

function expired(row: DraftRow) {
  return Date.now() - row.updatedAt > MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

/** Skriver ét sekunds lyd. Første chunk (nummer 0) erstatter en tidligere kladde til samme emne. */
export function saveDraftChunk(
  key: DraftKey,
  index: number,
  data: Blob,
  meta: { mimeType: string; durationMs: number },
) {
  const id = draftId(key);
  return transact('readwrite', (drafts, chunks) => {
    if (index === 0) chunks.delete(chunksOf(id));
    chunks.put(data, [id, index]);
    drafts.put({ ...key, id, ...meta, updatedAt: Date.now() } satisfies DraftRow);
    return () => undefined;
  });
}

/** Lyden til et emne, hvis der ligger en kladde, der ikke er for gammel. */
export async function loadDraft(key: DraftKey): Promise<Draft | null> {
  const id = draftId(key);
  const found = await transact('readonly', (drafts, chunks) => {
    const row = drafts.get(id) as IDBRequest<DraftRow | undefined>;
    const data = chunks.getAll(chunksOf(id)) as IDBRequest<Blob[]>;
    return () => ({ row: row.result, data: data.result });
  });
  if (!found?.row || found.data.length === 0) return null;
  if (expired(found.row)) {
    await deleteDraft(key);
    return null;
  }
  return {
    blob: new Blob(found.data, { type: found.row.mimeType }),
    durationMs: found.row.durationMs,
  };
}

/** Emnet med den nyeste kladde i en bog, så interviewet kan åbne der. */
export async function latestDraftTopic(userId: string, bookId: string): Promise<string | null> {
  const rows = await transact('readonly', (drafts) => {
    const all = drafts.getAll() as IDBRequest<DraftRow[]>;
    return () => all.result;
  });
  const latest = (rows ?? [])
    .filter((row) => row.userId === userId && row.bookId === bookId && !row.part && !expired(row))
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
  return latest?.topicKey ?? null;
}

export function deleteDraft(key: DraftKey) {
  return transact('readwrite', (drafts, chunks) => {
    remove(drafts, chunks, draftId(key));
    return () => undefined;
  });
}

/** Lægger en færdig del til side, til den er sendt. Svarer med dens id, eller null, hvis lageret fejler. */
export function savePart(key: DraftKey, draft: Draft, input: PartInput): Promise<string | null> {
  const id = JSON.stringify([key.userId, key.bookId, key.topicKey, 'part', crypto.randomUUID()]);
  return transact('readwrite', (drafts, chunks) => {
    chunks.put(draft.blob, [id, 0]);
    drafts.put({
      ...key,
      id,
      mimeType: draft.blob.type,
      durationMs: draft.durationMs,
      updatedAt: Date.now(),
      part: input,
    } satisfies DraftRow);
    return () => id;
  });
}

/** Delene i en bog, der ikke er sendt endnu, de ældste først. */
export async function loadParts(userId: string, bookId: string): Promise<Part[]> {
  const found = await transact('readonly', (drafts, chunks) => {
    const parts: (Part & { at: number })[] = [];
    const rows = drafts.getAll() as IDBRequest<DraftRow[]>;
    rows.onsuccess = () => {
      for (const row of rows.result) {
        const input = row.part;
        if (!input || row.userId !== userId || row.bookId !== bookId || expired(row)) continue;
        const data = chunks.get([row.id, 0]) as IDBRequest<Blob | undefined>;
        data.onsuccess = () => {
          if (!data.result) return;
          const draft = { blob: data.result, durationMs: row.durationMs };
          parts.push({ id: row.id, draft, input, at: row.updatedAt });
        };
      }
    };
    return () => parts;
  });
  return (found ?? []).sort((a, b) => a.at - b.at).map(({ id, draft, input }) => ({ id, draft, input }));
}

export function deletePart(id: string) {
  return transact('readwrite', (drafts, chunks) => {
    remove(drafts, chunks, id);
    return () => undefined;
  });
}

/**
 * Sletter kladder, der er for gamle eller tilhører en anden end den, der er
 * logget ind. Uden bruger (logget ud) slettes alle, så en delt enhed ikke
 * gemmer en andens lyd.
 */
export function pruneDrafts(userId: string | null) {
  return transact('readwrite', (drafts, chunks) => {
    const request = drafts.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      const row = cursor.value as DraftRow;
      if (row.userId !== userId || expired(row)) remove(drafts, chunks, row.id);
      cursor.continue();
    };
    return () => undefined;
  });
}
