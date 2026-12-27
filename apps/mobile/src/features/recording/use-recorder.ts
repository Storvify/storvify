import { MAX_ANSWER_SECONDS, type AudioMimeType } from '@storvify/shared';
import * as Crypto from 'expo-crypto';
import {
  RecordingPresets,
  requestNotificationPermissionsAsync,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
  type RecordingStatus,
} from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { enterRecordingMode, leaveRecordingMode } from '../player/audio-mode';
import { beginDraft, deleteDraft, deleteRecording, finishDraft, type Draft, type DraftKey } from './drafts';

type RecorderState = 'idle' | 'recording' | 'paused' | 'recorded';
type RecorderError = 'denied' | 'failed';
export type Recording = Draft;

/** Optagelserne er m4a med aac på både iOS og Android; api'en kender den som audio/mp4. */
export const RECORDING_MIME_TYPE: AudioMimeType = 'audio/mp4';

// Tale i mono, men bedre end browserens opus: 96 kbit/s er ca. 7 MB for 10
// minutter, under api'ens MAX_AUDIO_BYTES. Måleren giver lydniveauet til skærmen.
const OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 96_000,
  isMeteringEnabled: true,
};
// Så tit læses optageren, og dermed lydniveauet. Sjældnere hakker bølgen.
export const LEVEL_MS = 100;
// Bølgen glider hen til hver ny måling i stedet for at springe. Kører på
// UI-tråden, så den ikke venter på, at skærmen tegnes igen.
export const levelTransition = (property: 'height' | 'transform') => ({
  transitionProperty: property,
  transitionDuration: LEVEL_MS,
  transitionTimingFunction: 'linear' as const,
});
// Samme deling som på web (apps/app/src/lib/use-recorder.ts): en lang
// optagelse deles hvert 5. minut, så en del kan sendes, før Cloudflare
// afbryder en upload efter ca. 100 sekunder, også på langsomt net.
const PART_SECONDS = 5 * 60;
// Android giver ikke mikrofonen til en ny del, der starter i baggrunden: den
// optager bare stilhed. Der skiftes derfor kun del, mens appen er fremme
// (effekten i useRecorder), og i baggrunden fortsætter delen, til den ikke må
// blive længere, og stopper så med "Gem".
const android = Platform.OS === 'android';
const PART_LIMIT_SECONDS = android ? MAX_ANSWER_SECONDS : PART_SECONDS;
// Så længe skal mikrofonen give helt nul lyd, før skærmen siger det, som på
// web (DEAD_SECONDS). Måleren giver -160 dBFS ved nul lyd; en mikrofon, der
// virker, giver altid lidt støj langt over -120, også i et stille rum.
const DEAD_SECONDS = 10;
const DEAD_DB = -120;

// Den del, der optages nu.
type Part = {
  id: string;
  uri: string;
  // Hvor i tiden delen startede, og dens loft.
  start: number;
  limit: number;
  // Fortsætter i en ny del ved loftet (start med onPart).
  roll: boolean;
  draftKey: DraftKey | null;
};
// Hvorfor optageren stoppes. roll: videre i en ny del. null: den stoppede af sig
// selv ved loftet, eller med Stop i Androids notifikation.
type Stopping = 'stop' | 'park' | 'discard' | 'roll' | null;

/**
 * Optager ét svar med expo-audio. Appens udgave af webbens useRecorder med
 * samme funktioner, så interview-skærmen kan bygges på samme måde.
 *
 * Lyden bliver på enheden, til brugeren gemmer (audioBody giver den til
 * api'en), så "Optag igen" ikke sender noget. Optagelsen stopper af sig selv
 * efter MAX_ANSWER_SECONDS, eller fortsætter i en ny del hvert PART_SECONDS,
 * når den er startet med onPart. En pause stopper tiden og tæller ikke med.
 *
 * Optagelsen fortsætter, når appen går i baggrunden eller skærmen slukkes.
 * Et opkald eller Siri sætter den på pause (interrupted), og den fortsætter
 * af sig selv bagefter.
 *
 * Startes den med en nøgle, ligger optagelsen som kladde på enheden
 * (drafts.ts), så den overlever, at appen lukkes, når den er stoppet. Kladden
 * slettes, når optagelsen kasseres eller nulstilles; en gammel kladde hentes
 * ind med restore. park lægger optagelsen til side som kladde.
 */
export function useRecorder() {
  // Kaldes, når optageren er stoppet. Via en ref, fordi expo-audio kun tager
  // lytteren, da optageren blev lavet.
  const onFinished = useRef<(status: RecordingStatus) => void>(() => undefined);
  // Ryddes først op, før expo-audio frigiver optageren (effekterne ryddes op i
  // rækkefølge), så filen er færdig: lukkes skærmen midt i en optagelse, bliver
  // den liggende som kladde.
  const recorderRef = useRef<ReturnType<typeof useAudioRecorder> | null>(null);
  useEffect(
    () => () => {
      const current = part.current;
      if (!current) return;
      stopping.current = 'park';
      const durationMs = recordedMs();
      // Uden en nøgle (stemmeprøven) er der ingen kladde at hente ind igen, så lyden slettes.
      void recorderRef.current
        ?.stop()
        .then(() => (current.draftKey ? finishDraft(current.id, durationMs) : deleteRecording(current)));
      void leaveRecordingMode().catch(() => undefined);
    },
    [],
  );
  const recorder = useAudioRecorder(OPTIONS, (status) => onFinished.current(status));
  recorderRef.current = recorder;
  const status = useAudioRecorderState(recorder, LEVEL_MS);

  const [state, setState] = useState<RecorderState>('idle');
  const [stoppedSeconds, setSeconds] = useState(0);
  const [error, setError] = useState<RecorderError | null>(null);
  const [recording, setRecording] = useState<Recording | null>(null);
  const part = useRef<Part | null>(null);
  const stopping = useRef<Stopping>(null);
  const onPartRef = useRef<((part: Recording) => void) | null>(null);
  const onRecorded = useRef<((recording: Recording) => void) | null>(null);
  // Kladden, optagelsen eller den hentede kladde hører til.
  const draft = useRef<{ key: DraftKey | null; recording: Recording } | null>(null);
  // Delens optagne tid, som den sidst blev målt. Optageren nulstiller den, når den stopper.
  const lastDurationMs = useRef(0);
  // Android stopper målingen (en timer), mens appen er i baggrunden, så dér
  // tælles tiden med uret: det optagne før en pause, og hvornår den nu kører fra.
  const clock = useRef<{ ms: number; since: number | null }>({ ms: 0, since: null });
  function recordedMs() {
    if (!android) return lastDurationMs.current;
    const { ms, since } = clock.current;
    return since === null ? ms : ms + Date.now() - since;
  }
  // Om delen er kommet i gang, så en pause fra systemet kan skelnes fra opstarten.
  const heard = useRef(false);
  // Hvor i tiden den nuværende del startede.
  const [partStart, setPartStart] = useState(0);

  const active = state === 'recording' || state === 'paused';
  if (active && status.isRecording) {
    heard.current = true;
    lastDurationMs.current = status.durationMillis;
  }

  // Mikrofonen giver ingen lyd, mens der optages (frakoblet, eller taget af en
  // anden app uden at sige det, som Android kan). Optagelsen kører videre, og
  // skærmen siger det (micLost), til der kommer lyd igen.
  // Stilheden måles på optagerens egen tid, der starter forfra i hver ny del.
  const deadFrom = useRef<number | null>(null);
  const dead =
    state === 'recording' &&
    status.isRecording &&
    status.metering !== undefined &&
    status.metering <= DEAD_DB;
  if (!dead) deadFrom.current = null;
  else if (deadFrom.current === null || status.durationMillis < deadFrom.current) {
    deadFrom.current = status.durationMillis;
  }
  const micLost =
    deadFrom.current !== null && status.durationMillis - deadFrom.current >= DEAD_SECONDS * 1000;

  // Under optagelsen tæller optageren tiden (uden pauser); ellers står den stille.
  const seconds = active ? partStart + Math.floor(status.durationMillis / 1000) : stoppedSeconds;

  // Starter en ny del med sin egen fil. Svarer om den kom i gang.
  async function record(from: number, limit: number, roll: boolean, draftKey: DraftKey | null) {
    const id = Crypto.randomUUID();
    // Uden kladde lægges filen i cachen, og den slettes, når optagelsen er brugt.
    await recorder.prepareToRecordAsync({ ...OPTIONS, fileName: id, directory: draftKey ? 'document' : 'cache' });
    const uri = recorder.uri ?? '';
    if (draftKey) await beginDraft(draftKey, id, uri);
    part.current = { id, uri, start: from, limit, roll, draftKey };
    heard.current = false;
    lastDurationMs.current = 0;
    recorder.record({ forDuration: limit });
    clock.current = { ms: 0, since: Date.now() };
    setPartStart(from);
    // Blev der trykket stop midt i skiftet til en ny del, stoppes den nye med det samme.
    const requested = stopping.current;
    stopping.current = null;
    if (requested) stopAs(requested);
  }

  onFinished.current = (finished) => {
    const current = part.current;
    if (!finished.isFinished || !current) return;
    const why = stopping.current;
    stopping.current = null;
    part.current = null;
    const done: Recording = {
      id: current.id,
      uri: finished.url ?? current.uri,
      durationMs: Math.min(recordedMs(), current.limit * 1000),
    };

    if (why === 'discard' || finished.hasError || !finished.url || done.durationMs === 0) {
      void deleteRecording(done);
      void leaveRecordingMode().catch(() => undefined);
      if (why === 'discard') return;
      setError('failed');
      setState('idle');
      return;
    }
    if (current.draftKey) void finishDraft(done.id, done.durationMs);

    // Delen gives videre, og optagelsen fortsætter i en ny.
    if ((why === 'roll' || (why === null && !android)) && current.roll && onPartRef.current) {
      onPartRef.current(done);
      const from = current.start + Math.round(done.durationMs / 1000);
      record(from, PART_LIMIT_SECONDS, true, current.draftKey).catch(() => {
        void leaveRecordingMode().catch(() => undefined);
        setError('failed');
        setState('idle');
      });
      return;
    }

    void leaveRecordingMode().catch(() => undefined);
    if (why === 'park') return;
    draft.current = { key: current.draftKey, recording: done };
    setRecording(done);
    setSeconds(current.start + Math.round(done.durationMs / 1000));
    onRecorded.current?.(done);
    onRecorded.current = null;
    setState('recorded');
  };

  // offsetSeconds lader tiden fortsætte, hvor en tidligere del slap. Uden
  // onPart gælder loftet for delene tilsammen, og optagelsen stopper ved det.
  // Med onPart fortsætter optagelsen i en ny del hvert PART_SECONDS: den
  // færdige del gives til onPart (gem den med useAnswerParts.add).
  // Svarer om mikrofonen blev åbnet.
  async function start(
    draftKey?: DraftKey,
    { offsetSeconds = 0, onPart }: { offsetSeconds?: number; onPart?: (part: Recording) => void } = {},
  ): Promise<boolean> {
    setError(null);
    const permission = await requestRecordingPermissionsAsync().catch(() => null);
    if (!permission?.granted) {
      setError(permission ? 'denied' : 'failed');
      return false;
    }
    // Android viser en notifikation, mens der optages i baggrunden, men fra
    // Android 13 kun med lov. Et nej stopper ikke optagelsen.
    if (android) await requestNotificationPermissionsAsync().catch(() => undefined);
    try {
      await enterRecordingMode();
      onPartRef.current = onPart ?? null;
      stopping.current = null;
      await record(
        offsetSeconds,
        onPart ? PART_LIMIT_SECONDS : MAX_ANSWER_SECONDS - offsetSeconds,
        Boolean(onPart),
        draftKey ?? null,
      );
    } catch {
      setError('failed');
      void leaveRecordingMode().catch(() => undefined);
      return false;
    }
    draft.current = null;
    setRecording(null);
    setSeconds(offsetSeconds);
    setState('recording');
    return true;
  }

  function stopAs(why: Exclude<Stopping, null>) {
    if (!active) return;
    stopping.current = why;
    // Midt i skiftet til en ny del er der ingen at stoppe endnu; record stopper den.
    if (part.current) void recorder.stop().catch(() => undefined);
  }

  // På Android skiftes delen her og ikke ved optagerens eget loft (PART_LIMIT_SECONDS).
  // Målingen tegner skærmen igen, så længe appen er fremme, og så tjekkes tiden.
  useEffect(() => {
    if (!android || state !== 'recording' || !part.current?.roll || stopping.current) return;
    if (AppState.currentState === 'active' && recordedMs() >= PART_SECONDS * 1000) stopAs('roll');
  });

  function stop(then?: (recording: Recording) => void) {
    onRecorded.current = then ?? null;
    stopAs('stop');
  }

  function pause() {
    if (state !== 'recording') return;
    recorder.pause();
    clock.current = { ms: recordedMs(), since: null };
    setState('paused');
  }

  function resume() {
    if (state !== 'paused') return;
    recorder.record();
    clock.current = { ...clock.current, since: Date.now() };
    setState('recording');
  }

  // Start forfra: optagelsen smides væk og mikrofonen slippes.
  function discard() {
    stopAs('discard');
    reset();
  }

  // Emnet forlades midt i en optagelse ("Skift emne"): mikrofonen slippes, og
  // lyden bliver liggende som kladde, så den hentes ind igen med restore.
  function park() {
    stopAs('park');
    draft.current = null;
    setRecording(null);
    setSeconds(0);
    setPartStart(0);
    setError(null);
    setState('idle');
  }

  // Nulstilles optagelsen, er den enten gemt eller valgt fra, så kladden og filen slettes.
  function reset() {
    const saved = draft.current;
    if (saved?.key) void deleteDraft(saved.key);
    if (saved) void deleteRecording(saved.recording);
    draft.current = null;
    setRecording(null);
    setSeconds(0);
    setPartStart(0);
    setError(null);
    setState('idle');
  }

  // Henter en kladde ind som en færdig optagelse, der kan gemmes eller optages
  // forfra. Er der gået en optagelse i gang imens, vinder den.
  function restore(saved: Recording, key: DraftKey) {
    if (part.current) return;
    draft.current = { key, recording: saved };
    setRecording(saved);
    setSeconds(Math.round(saved.durationMs / 1000));
    setPartStart(0);
    setError(null);
    setState('recorded');
  }

  return {
    state,
    seconds,
    // Hvor i tiden den del, der optages nu, startede (start med onPart).
    partStart,
    error,
    recording,
    // Lydniveauet i dBFS (-160 er stilhed), så skærmen kan vise, at man bliver hørt.
    level: active ? (status.metering ?? null) : null,
    // Det, skærmen skal sige om optagelsen (mobile.interview.<notice>):
    // interrupted: systemet har sat den på pause (opkald, Siri, en anden app
    // tog mikrofonen), og den fortsætter af sig selv, når det er overstået.
    // micLost: mikrofonen giver ingen lyd.
    notice: (state === 'recording' && heard.current && !status.isRecording
      ? 'interrupted'
      : micLost
        ? 'micLost'
        : null) as 'interrupted' | 'micLost' | null,
    start,
    stop,
    pause,
    resume,
    discard,
    park,
    reset,
    restore,
  };
}
