import { useSyncExternalStore } from 'react';
import { getState, getTime, subscribeClock, subscribeState, type PlayerState } from './engine';

/** Hvad der spilles lige nu. Tiden er ikke med; den læses med usePlayerTime. */
export function usePlayer(): PlayerState {
  return useSyncExternalStore(subscribeState, getState);
}

// Hyppigt nok til, at et ord lyser op, når det siges.
const TICK_MS = 80;

function subscribe(listener: () => void) {
  const timer = setInterval(listener, TICK_MS);
  const unsubscribe = subscribeClock(listener);
  return () => {
    clearInterval(timer);
    unsubscribe();
  };
}

/**
 * En værdi, der følger tiden i lyden, fx det aktuelle ord. Komponenten tegnes
 * kun igen, når værdien skifter, så vælg noget groft (et nummer, hele sekunder).
 */
export function usePlayerTime<T extends string | number | boolean>(select: (seconds: number) => T): T {
  return useSyncExternalStore(subscribe, () => select(getTime()));
}
