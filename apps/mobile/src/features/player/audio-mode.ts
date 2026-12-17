import { setAudioModeAsync } from 'expo-audio';
import { useSyncExternalStore } from 'react';

// Telefonen har én lydsession, som optagelsen og afspilleren deler. Her skiftes
// der mellem dem, så de ikke kan ødelægge hinandens tilstand: en optagelse
// sætter afspilleren på pause, og afspilleren starter ikke, mens der optages
// (på iOS ville skiftet til afspilning stoppe optagelsen).

// Mikrofonen holdes, mens appen er i baggrunden eller skærmen er slukket, og
// andre apps' lyd holder pause imens. Kræver enableBackgroundRecording i app.config.ts.
const RECORDING_MODE = {
  allowsRecording: true,
  allowsBackgroundRecording: true,
  playsInSilentMode: true,
  interruptionMode: 'doNotMix',
} as const;
const IDLE_MODE = { allowsRecording: false, allowsBackgroundRecording: false } as const;
// Lyden fortsætter på låst skærm og spiller, selv om telefonen er sat på lydløs.
const PLAYBACK_MODE = {
  allowsRecording: false,
  allowsBackgroundRecording: false,
  playsInSilentMode: true,
  shouldPlayInBackground: true,
  interruptionMode: 'doNotMix',
} as const;

let recording = false;
const listeners = new Set<() => void>();

function setRecording(next: boolean) {
  if (recording === next) return;
  recording = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Kaldes, før en optagelse starter: afspilleren holder pause, og mikrofonen må bruges. */
export async function enterRecordingMode() {
  setRecording(true);
  await setAudioModeAsync(RECORDING_MODE);
}

/** Kaldes, når optagelsen er slut eller mislykkedes: mikrofonen slippes. */
export async function leaveRecordingMode() {
  setRecording(false);
  await setAudioModeAsync(IDLE_MODE);
}

/** Gør klar til afspilning. Svarer nej, hvis der optages. */
export async function enterPlaybackMode(): Promise<boolean> {
  if (recording) return false;
  await setAudioModeAsync(PLAYBACK_MODE);
  // En optagelse kan være startet imens; så skal dens tilstand stå sidst.
  if (recording) await setAudioModeAsync(RECORDING_MODE);
  return !recording;
}

/** Om der optages nu. Afspil-knapper er slået fra imens. */
export function useIsRecording(): boolean {
  return useSyncExternalStore(subscribe, () => recording);
}

/** Kaldes, hver gang en optagelse starter. */
export function onRecordingStart(listener: () => void) {
  return subscribe(() => {
    if (recording) listener();
  });
}
