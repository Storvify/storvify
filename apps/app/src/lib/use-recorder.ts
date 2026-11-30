import { MAX_ANSWER_SECONDS } from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';
import { deleteDraft, saveDraftChunk, type Draft, type DraftKey } from './answer-draft';

export type RecorderState = 'idle' | 'recording' | 'paused' | 'recorded';
export type RecorderError = 'denied' | 'failed';
export type Recording = Draft;

// Safari optager kun mp4; de andre foretrækker webm eller ogg med opus.
const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];

/**
 * Optager ét svar med MediaRecorder. Lyden bliver i browseren, til brugeren
 * gemmer, så "Optag igen" ikke sender noget. Optagelsen stopper af sig selv
 * efter MAX_ANSWER_SECONDS, og mikrofonen slippes, når den stopper. Under
 * optagelsen lytter en AnalyserNode med på samme mikrofon, så skærmen kan vise,
 * at man bliver hørt; den rører ikke selve optagelsen. En pause stopper tiden
 * og optagelsen, til den fortsætter, og tæller ikke med i længden.
 *
 * Startes den med en nøgle, skrives lyden løbende som kladde på enheden
 * (answer-draft.ts), så den overlever, at siden lukkes. Kladden slettes, når
 * optagelsen kasseres eller nulstilles; en gammel kladde hentes ind med restore.
 * park lægger optagelsen til side som kladde uden at slette den.
 */
export function useRecorder() {
  const [state, setState] = useState<RecorderState>('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<RecorderError | null>(null);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  // Tid på pause i alt og hvornår den nuværende pause startede, så længden kun tæller optagelsen.
  const pausedMs = useRef(0);
  const pausedAt = useRef<number | null>(null);
  const elapsed = useRef(0);
  // Sat af "Start forfra", så optagelsen ikke gemmes, når den stopper.
  const discarding = useRef(false);
  // Kaldes med lyden, når en optagelse, der er stoppet med stop(onRecorded), er klar.
  const onRecorded = useRef<((recording: Recording) => void) | null>(null);
  // Optageren, der er lagt til side med park(): når den stopper, bliver lyden
  // liggende som kladde og kommer ikke frem som en færdig optagelse.
  const parked = useRef<MediaRecorder | null>(null);
  // Kladden, optagelsen eller den hentede kladde hører til.
  const draft = useRef<DraftKey | null>(null);
  elapsed.current = seconds;

  useEffect(() => {
    if (state !== 'recording') return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    // Loftet gælder optaget tid, så resten regnes fra, hvor langt man er.
    const limit = setTimeout(
      () => stopRecorder(recorder.current),
      Math.max(0, MAX_ANSWER_SECONDS - elapsed.current) * 1000,
    );
    return () => {
      clearInterval(timer);
      clearTimeout(limit);
    };
  }, [state]);

  // Man taler i minutter uden at røre telefonen, og slukker skærmen, stopper
  // mikrofonen på iPhone. Skærmen holdes derfor tændt, mens der optages (#96).
  // Låsen slippes af browseren, når siden går i baggrunden, så den tages igen,
  // når man kommer tilbage. Uden Wake Lock (ældre browsere) sker der ingenting.
  useEffect(() => {
    if (state !== 'recording' || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let active = true;
    const acquire = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (sentinel) => {
          if (active) lock = sentinel;
          else void sentinel.release();
        },
        () => undefined,
      );
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release();
    };
  }, [state]);

  // Lukkes skærmen midt i en optagelse, slippes mikrofonen.
  useEffect(() => () => stopRecorder(recorder.current), []);

  // offsetSeconds lader tiden fortsætte, hvor en tidligere del slap. Loftet
  // gælder så for delene tilsammen; den nye dels længde regnes for sig.
  // Svarer om mikrofonen blev åbnet.
  async function start(draftKey?: DraftKey, offsetSeconds = 0): Promise<boolean> {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      setError(err instanceof DOMException && err.name === 'NotAllowedError' ? 'denied' : 'failed');
      return false;
    }
    const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    const media = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    const startedAt = Date.now();
    // Safari kan starte den på pause efter tilladelsen til mikrofonen; resume tager den.
    const audio = new AudioContext();
    void audio.resume();
    const node = audio.createAnalyser();
    node.fftSize = 512;
    node.smoothingTimeConstant = 0.75;
    audio.createMediaStreamSource(stream).connect(node);
    // Api'en og bucket'en kender kun typen uden codecs.
    const type = () => media.mimeType.split(';')[0] ?? '';
    // Stoppet ved loftet kommer lidt for sent, så længden holdes under loftet.
    const durationMs = () =>
      Math.min(
        Date.now() - startedAt - pausedMs.current - (pausedAt.current ? Date.now() - pausedAt.current : 0),
        (MAX_ANSWER_SECONDS - offsetSeconds) * 1000,
      );
    media.ondataavailable = (event) => {
      if (event.data.size === 0) return;
      chunks.push(event.data);
      if (draftKey && !discarding.current) {
        void saveDraftChunk(draftKey, chunks.length - 1, event.data, {
          mimeType: type(),
          durationMs: durationMs(),
        });
      }
    };
    // Går siden i baggrunden, kan telefonen lukke den uden varsel. Lyden siden
    // sidste chunk skrives derfor med det samme.
    const flush = () => {
      if (document.visibilityState === 'hidden' && media.state !== 'inactive') media.requestData();
    };
    document.addEventListener('visibilitychange', flush);
    media.onstop = () => {
      document.removeEventListener('visibilitychange', flush);
      stream.getTracks().forEach((track) => track.stop());
      void audio.close();
      setAnalyser(null);
      if (discarding.current || parked.current === media) return;
      const done = { blob: new Blob(chunks, { type: type() }), durationMs: durationMs() };
      setRecording(done);
      onRecorded.current?.(done);
      onRecorded.current = null;
      setState('recorded');
    };
    media.start(1000);
    recorder.current = media;
    draft.current = draftKey ?? null;
    pausedMs.current = 0;
    pausedAt.current = null;
    discarding.current = false;
    setAnalyser(node);
    setSeconds(offsetSeconds);
    setState('recording');
    return true;
  }

  function stop(then?: (recording: Recording) => void) {
    onRecorded.current = then ?? null;
    stopRecorder(recorder.current);
  }

  function pause() {
    if (recorder.current?.state !== 'recording') return;
    recorder.current.pause();
    pausedAt.current = Date.now();
    setState('paused');
  }

  function resume() {
    if (recorder.current?.state !== 'paused') return;
    recorder.current.resume();
    if (pausedAt.current) pausedMs.current += Date.now() - pausedAt.current;
    pausedAt.current = null;
    setState('recording');
  }

  // Start forfra: optagelsen smides væk og mikrofonen slippes.
  function discard() {
    discarding.current = true;
    stopRecorder(recorder.current);
    reset();
  }

  // Emnet forlades midt i en optagelse ("Skift emne"): mikrofonen slippes, og
  // lyden bliver liggende som kladde på enheden, så den hentes ind igen med
  // restore, når man kommer tilbage til emnet. Det sidste stykke lyd skrives
  // til kladden, når optageren stopper.
  function park() {
    parked.current = recorder.current;
    stopRecorder(recorder.current);
    draft.current = null;
    setRecording(null);
    setSeconds(0);
    setError(null);
    setState('idle');
  }

  // Nulstilles optagelsen, er den enten gemt eller valgt fra, så kladden slettes.
  function reset() {
    if (draft.current) void deleteDraft(draft.current);
    draft.current = null;
    setRecording(null);
    setSeconds(0);
    setError(null);
    setState('idle');
  }

  // Henter en kladde ind som en færdig optagelse, der kan gemmes eller optages
  // forfra. Er der gået en optagelse i gang imens, vinder den.
  function restore(saved: Recording, key: DraftKey) {
    if (recorder.current?.state === 'recording' || recorder.current?.state === 'paused') return;
    draft.current = key;
    setRecording(saved);
    setSeconds(Math.round(saved.durationMs / 1000));
    setError(null);
    setState('recorded');
  }

  return {
    state,
    seconds,
    error,
    recording,
    analyser,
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

// stop() på en optager, der allerede er stoppet, kaster en fejl. En optager på
// pause kan stoppes.
function stopRecorder(media: MediaRecorder | null) {
  if (media?.state === 'recording' || media?.state === 'paused') media.stop();
}
