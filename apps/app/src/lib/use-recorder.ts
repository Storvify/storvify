import { MAX_ANSWER_SECONDS } from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';

export type RecorderState = 'idle' | 'recording' | 'paused' | 'recorded';
export type RecorderError = 'denied' | 'failed';
export type Recording = { blob: Blob; durationMs: number };

// Safari optager kun mp4; de andre foretrækker webm eller ogg med opus.
const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];

/**
 * Optager ét svar med MediaRecorder. Lyden bliver i browseren, til brugeren
 * gemmer, så "Optag igen" ikke sender noget. Optagelsen stopper af sig selv
 * efter MAX_ANSWER_SECONDS, og mikrofonen slippes, når den stopper. Under
 * optagelsen lytter en AnalyserNode med på samme mikrofon, så skærmen kan vise,
 * at man bliver hørt; den rører ikke selve optagelsen. En pause stopper tiden
 * og optagelsen, til den fortsætter, og tæller ikke med i længden.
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

  // Lukkes skærmen midt i en optagelse, slippes mikrofonen.
  useEffect(() => () => stopRecorder(recorder.current), []);

  async function start() {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      setError(err instanceof DOMException && err.name === 'NotAllowedError' ? 'denied' : 'failed');
      return;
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
    media.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    media.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      void audio.close();
      setAnalyser(null);
      if (discarding.current) return;
      // Api'en og bucket'en kender kun typen uden codecs.
      const type = media.mimeType.split(';')[0] ?? '';
      const paused = pausedMs.current + (pausedAt.current ? Date.now() - pausedAt.current : 0);
      const done = { blob: new Blob(chunks, { type }), durationMs: Date.now() - startedAt - paused };
      setRecording(done);
      onRecorded.current?.(done);
      onRecorded.current = null;
      setState('recorded');
    };
    media.start(1000);
    recorder.current = media;
    pausedMs.current = 0;
    pausedAt.current = null;
    discarding.current = false;
    setAnalyser(node);
    setSeconds(0);
    setState('recording');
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

  function reset() {
    setRecording(null);
    setSeconds(0);
    setError(null);
    setState('idle');
  }

  return { state, seconds, error, recording, analyser, start, stop, pause, resume, discard, reset };
}

// stop() på en optager, der allerede er stoppet, kaster en fejl. En optager på
// pause kan stoppes.
function stopRecorder(media: MediaRecorder | null) {
  if (media?.state === 'recording' || media?.state === 'paused') media.stop();
}
