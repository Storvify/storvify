import type { AiDraftFormat } from '@storvify/shared';
import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * Et AI-forslag, der stadig laves, efter editoren er lukket. Jobbet kører
 * videre på serveren (resultatet beholdes 1 time); her huskes det, der skal
 * til for at åbne editoren igen. Kun ét ad gangen: et nyt erstatter det gamle.
 * Lever kun i fanen, ikke efter genindlæsning.
 */
export interface ParkedAiDraft {
  jobId: string;
  startedAt: number;
  ideaText: string;
  format: AiDraftFormat;
  idea?: { id: string; body: string };
  day: string;
  time?: string;
}

let parked: ParkedAiDraft | null = null;
const listeners = new Set<() => void>();

function set(next: ParkedAiDraft | null) {
  parked = next;
  for (const listener of listeners) listener();
}

export const parkAiDraft = (job: ParkedAiDraft) => set(job);
export const clearAiDraft = () => set(null);

export function useParkedAiDraft(): ParkedAiDraft | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => parked,
  );
}

/** Tiden siden startedAt som "m:ss", opdateret hvert sekund. Tom uden start. */
export function useElapsed(startedAt: number | null): string {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  if (startedAt === null) return '';
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
