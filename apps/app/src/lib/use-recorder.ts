import { MAX_ANSWER_SECONDS } from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';

export type RecorderState = 'idle' | 'recording' | 'recorded';
export type RecorderError = 'denied' | 'failed';
export type Recording = { blob: Blob; durationMs: number };

// Safari optager kun mp4; de andre foretrækker webm eller ogg med opus.
const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];

/**
 * Optager ét svar med MediaRecorder. Lyden bliver i browseren, til brugeren
 * gemmer, så "Optag igen" ikke sender noget. Optagelsen stopper af sig selv
 * efter MAX_ANSWER_SECONDS, og mikrofonen slippes, når den stopper. Under
 * optagelsen lytter en AnalyserNode med på samme mikrofon, så skærmen kan vise,
 * at man bliver hørt; den rører ikke selve optagelsen.
 */
export function useRecorder() {
  const [state, setState] = useState<RecorderState>('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<RecorderError | null>(null);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (state !== 'recording') return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    const limit = setTimeout(() => stopRecorder(recorder.current), MAX_ANSWER_SECONDS * 1000);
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
      // Api'en og bucket'en kender kun typen uden codecs.
      const type = media.mimeType.split(';')[0] ?? '';
      setRecording({ blob: new Blob(chunks, { type }), durationMs: Date.now() - startedAt });
      setState('recorded');
    };
    media.start(1000);
    recorder.current = media;
    setAnalyser(node);
    setSeconds(0);
    setState('recording');
  }

  function stop() {
    stopRecorder(recorder.current);
  }

  function reset() {
    setRecording(null);
    setSeconds(0);
    setError(null);
    setState('idle');
  }

  return { state, seconds, error, recording, analyser, start, stop, reset };
}

// stop() på en optager, der allerede er stoppet, kaster en fejl.
function stopRecorder(media: MediaRecorder | null) {
  if (media?.state === 'recording') media.stop();
}
