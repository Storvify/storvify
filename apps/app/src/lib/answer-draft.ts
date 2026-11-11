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

const DB_NAME = 'storvify-drafts';
const DB_VERSION = 1;
// Én række pr. kladde med det, der skal til for at vise og gemme den.
const DRAFTS = 'drafts';
// Lyden pr. sekund, med nøglen [kladdens id, nummer].
const CHUNKS = 'chunks';
const MAX_AGE_DAYS = 7;

export type DraftKey = { userId: string; bookId: string; topicKey: string };
type DraftRow = DraftKey & { id: string; mimeType: string; durationMs: number; updatedAt: number };
export type Draft = { blob: Blob; durationMs: number };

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
    .filter((row) => row.userId === userId && row.bookId === bookId && !expired(row))
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
  return latest?.topicKey ?? null;
}

export function deleteDraft(key: DraftKey) {
  return transact('readwrite', (drafts, chunks) => {
    remove(drafts, chunks, draftId(key));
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
