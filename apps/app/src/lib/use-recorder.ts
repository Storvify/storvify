import { MAX_ANSWER_SECONDS } from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';
import { deleteDraft, saveDraftChunk, type Draft, type DraftKey } from './answer-draft';

type RecorderState = 'idle' | 'recording' | 'paused' | 'recorded';
type RecorderError = 'denied' | 'failed';
export type Recording = Draft;

/** Teksten til en fejl fra optageren: mikrofonen blev nægtet, eller den virkede ikke. */
export function recorderErrorKey(error: RecorderError | null) {
  return error === 'denied' ? 'interview.micDenied' : 'interview.micFailed';
}

// Safari optager kun mp4; de andre foretrækker webm eller ogg med opus.
const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
// En lang optagelse deles hvert 5. minut (ca. 5 MB), så en del kan sendes,
// før Cloudflare afbryder en upload efter ca. 100 sekunder, også på langsomt net.
const PART_SECONDS = 5 * 60;
// Så længe skal mikrofonen give helt nul lyd, før optagelsen holder pause og
// siger det. En mikrofon, der virker, giver altid lidt støj, også i et stille
// rum, så en pause i talen eller en lav stemme udløser det aldrig.
const DEAD_SECONDS = 10;

/**
 * Optager ét svar med MediaRecorder. Lyden bliver i browseren, til brugeren
 * gemmer, så "Optag igen" ikke sender noget. Optagelsen stopper af sig selv
 * efter MAX_ANSWER_SECONDS, eller fortsætter i en ny del hvert PART_SECONDS,
 * når den er startet med onPart. Mikrofonen slippes, når den stopper. Under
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
  // Mikrofonen holdt op med at give lyd midt i optagelsen (slukket, taget af
  // en anden app eller et opkald, eller trukket ud). Optagelsen holder pause
  // eller stopper som kladde, og siden siger det (MicLostDialog).
  const [micLost, setMicLost] = useState(false);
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
  // Den del, der optages nu: hvor i tiden den startede, dens loft, og om
  // optagelsen fortsætter i en ny del ved loftet (start med onPart).
  const part = useRef({ start: 0, limit: MAX_ANSWER_SECONDS, roll: false });
  // Hvor i tiden den nuværende del startede. Sætter også loftet igen for hver ny del.
  const [partStart, setPartStart] = useState(0);
  // Delen, der stoppes ved loftet for at fortsætte i en ny.
  const rolling = useRef<MediaRecorder | null>(null);
  elapsed.current = seconds;

  useEffect(() => {
    if (state !== 'recording') return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    // Loftet gælder delens optagne tid, så resten regnes fra, hvor langt den er.
    const { start, limit, roll } = part.current;
    const cap = setTimeout(
      () => {
        const media = recorder.current;
        if (roll && media?.state === 'recording') {
          rolling.current = media;
          media.stop();
        } else stopRecorder(media);
      },
      Math.max(0, limit - (elapsed.current - start)) * 1000,
    );
    return () => {
      clearInterval(timer);
      clearTimeout(cap);
    };
  }, [state, partStart]);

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

  // Helt nul lyd i DEAD_SECONDS: mikrofonen er død, så optagelsen holder pause.
  // Kun mens lyden kører (Safari kan sætte den på pause og give nul imens).
  useEffect(() => {
    if (state !== 'recording' || !analyser) return;
    const samples = new Float32Array(analyser.fftSize);
    let silent = 0;
    const timer = setInterval(() => {
      if (analyser.context.state !== 'running') return;
      analyser.getFloatTimeDomainData(samples);
      silent = samples.every((sample) => sample === 0) ? silent + 1 : 0;
      if (silent < DEAD_SECONDS) return;
      pause();
      setMicLost(true);
    }, 1000);
    return () => clearInterval(timer);
  }, [state, analyser]);

  // Lukkes skærmen midt i en optagelse, slippes mikrofonen.
  useEffect(
    () => () => {
      rolling.current = null;
      stopRecorder(recorder.current);
    },
    [],
  );

  // offsetSeconds lader tiden fortsætte, hvor en tidligere del slap. Uden
  // onPart gælder loftet for delene tilsammen, og optagelsen stopper ved det.
  // Med onPart fortsætter optagelsen i en ny del hvert PART_SECONDS, så man kan tale så
  // længe, man vil: den færdige del gives til onPart, og den nye del skrives
  // som kladde i stedet for den. Hver dels længde regnes for sig.
  // Svarer om mikrofonen blev åbnet.
  async function start(
    draftKey?: DraftKey,
    { offsetSeconds = 0, onPart }: { offsetSeconds?: number; onPart?: (part: Recording) => void } = {},
  ): Promise<boolean> {
    setError(null);
    setMicLost(false);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      setError(err instanceof DOMException && err.name === 'NotAllowedError' ? 'denied' : 'failed');
      return false;
    }
    const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    // Safari kan starte den på pause efter tilladelsen til mikrofonen; resume tager den.
    const audio = new AudioContext();
    void audio.resume();
    const node = audio.createAnalyser();
    node.fftSize = 512;
    node.smoothingTimeConstant = 0.75;
    audio.createMediaStreamSource(stream).connect(node);
    // Tager en anden app eller et opkald mikrofonen, holder optagelsen pause.
    // Forsvinder den helt, stopper optageren af sig selv, og lyden bliver en kladde.
    for (const track of stream.getAudioTracks()) {
      track.addEventListener('mute', () => {
        if (recorder.current?.state !== 'recording') return;
        pause();
        setMicLost(true);
      });
      track.addEventListener('ended', () => {
        if (!discarding.current && parked.current !== recorder.current) setMicLost(true);
      });
    }
    // Går siden i baggrunden, kan telefonen lukke den uden varsel. Lyden siden
    // sidste chunk skrives derfor med det samme.
    const flush = () => {
      const media = recorder.current;
      if (document.visibilityState === 'hidden' && media && media.state !== 'inactive') media.requestData();
    };
    document.addEventListener('visibilitychange', flush);

    // Én del af optagelsen: sin egen MediaRecorder og fil på samme mikrofon.
    function record(from: number, limitSeconds: number) {
      const media = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      const startedAt = Date.now();
      // Api'en og bucket'en kender kun typen uden codecs.
      const type = () => media.mimeType.split(';')[0] ?? '';
      // Stoppet ved loftet kommer lidt for sent, så længden holdes under loftet.
      const durationMs = () =>
        Math.min(
          Date.now() - startedAt - pausedMs.current - (pausedAt.current ? Date.now() - pausedAt.current : 0),
          limitSeconds * 1000,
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
      media.onstop = () => {
        const done = { blob: new Blob(chunks, { type: type() }), durationMs: durationMs() };
        // Loftet er nået: delen gives videre, og optagelsen fortsætter i en ny.
        // Den nye startes først her, efter delens sidste lyd er skrevet til
        // kladden, så de to deles lyd ikke blandes.
        if (rolling.current === media && onPart) {
          rolling.current = null;
          onPart(done);
          record(elapsed.current, PART_SECONDS);
          return;
        }
        document.removeEventListener('visibilitychange', flush);
        stream.getTracks().forEach((track) => track.stop());
        void audio.close();
        setAnalyser(null);
        if (discarding.current || parked.current === media) return;
        setRecording(done);
        onRecorded.current?.(done);
        onRecorded.current = null;
        setState('recorded');
      };
      media.start(1000);
      recorder.current = media;
      pausedMs.current = 0;
      pausedAt.current = null;
      part.current = { start: from, limit: limitSeconds, roll: Boolean(onPart) };
      setPartStart(from);
    }

    draft.current = draftKey ?? null;
    discarding.current = false;
    record(offsetSeconds, onPart ? PART_SECONDS : MAX_ANSWER_SECONDS - offsetSeconds);
    setAnalyser(node);
    setSeconds(offsetSeconds);
    setState('recording');
    return true;
  }

  function stop(then?: (recording: Recording) => void) {
    onRecorded.current = then ?? null;
    // Trykkes der midt i skiftet til en ny del, bliver den sidste del den færdige optagelse.
    rolling.current = null;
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
    rolling.current = null;
    stopRecorder(recorder.current);
    reset();
  }

  // Emnet forlades midt i en optagelse ("Skift emne"): mikrofonen slippes, og
  // lyden bliver liggende som kladde på enheden, så den hentes ind igen med
  // restore, når man kommer tilbage til emnet. Det sidste stykke lyd skrives
  // til kladden, når optageren stopper.
  function park() {
    parked.current = recorder.current;
    rolling.current = null;
    stopRecorder(recorder.current);
    draft.current = null;
    setRecording(null);
    setSeconds(0);
    setPartStart(0);
    setError(null);
    setState('idle');
  }

  // Nulstilles optagelsen, er den enten gemt eller valgt fra, så kladden slettes.
  function reset() {
    if (draft.current) void deleteDraft(draft.current);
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
    if (recorder.current?.state === 'recording' || recorder.current?.state === 'paused') return;
    draft.current = key;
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
    analyser,
    micLost,
    dismissMicLost: () => setMicLost(false),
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
