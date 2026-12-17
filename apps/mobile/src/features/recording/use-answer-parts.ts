import { hasStatus, useSaveAudioAnswer } from '@storvify/api-client';
import { File } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { deletePart, loadParts, savePart, type Draft, type DraftKey, type Part, type PartInput } from './drafts';
import { RECORDING_MIME_TYPE } from './use-recorder';

// Mislykkes en upload, prøves der igen efter 5 sekunder, så 10, 20 osv., højst hvert 2. minut.
const RETRY_MS = 5_000;
const MAX_RETRY_MS = 2 * 60_000;

/**
 * Lyden i en optagelse som body til api'en (useSaveAudioAnswer). expo/fetch
 * læser filen, når den sendes, og typen bliver Content-Type. Typen sættes her,
 * fordi filens egen type afhænger af telefonen (audio/mp4 eller audio/x-m4a).
 */
export function audioBody(draft: Draft): Blob {
  const file = new File(draft.uri);
  return { type: RECORDING_MIME_TYPE, size: file.size, arrayBuffer: () => file.arrayBuffer() } as Blob;
}

// En fejl, der kan gå over af sig selv: intet net, timeout, for mange kald eller fejl i api'en.
const transient = (error: unknown) => !hasStatus(error, 400, 401, 403, 404, 409, 413, 415, 422);

/**
 * Sender delene af en lang optagelse (useRecorder med onPart) som svar, mens
 * man taler videre. Appens udgave af webbens useAnswerParts: en del lægges
 * først på enheden (drafts.ts) og slettes dér, når api'en har den. Fejler
 * det, bliver den liggende og sendes igen, når appen kommer tilbage i
 * forgrunden, efter en pause, der bliver længere for hver fejl, med retry,
 * eller næste gang skærmen åbnes. Api'en gemmer den samme lyd én gang, så en
 * del, der sendes to gange, bliver ét svar.
 */
export function useAnswerParts(id: string, userId: string, bookId: string) {
  const save = useSaveAudioAnswer(id);
  const [failed, setFailed] = useState(false);
  // Dele, der ikke kunne lægges på enheden, fx med fuldt lager.
  const unstored = useRef<Part[]>([]);
  const sending = useRef<Promise<void> | null>(null);
  // Sendte dele, så en del, der ikke kan slettes fra enheden, ikke sendes igen og igen.
  const sent = useRef(new Set<string>());
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryMs = useRef(RETRY_MS);
  // Længden af dele, der er lagt til, men endnu ikke står i svarene, pr. emne.
  const [pending, setPending] = useState<Record<string, number>>({});
  const settle = (topicKey: string | undefined, ms: number) =>
    topicKey && setPending((all) => ({ ...all, [topicKey]: Math.max(0, (all[topicKey] ?? 0) + ms) }));

  // Én ad gangen og i rækkefølge, så delene bliver svar i den orden, de blev sagt.
  function send(): Promise<void> {
    if (retryTimer.current) clearTimeout(retryTimer.current);
    retryTimer.current = null;
    sending.current ??= (async () => {
      setFailed(false);
      try {
        for (;;) {
          const next =
            unstored.current[0] ??
            (await loadParts(userId, bookId)).find((part) => !sent.current.has(part.id));
          if (!next) return;
          await save.mutateAsync({
            input: { ...next.input, durationMs: next.draft.durationMs },
            audio: audioBody(next.draft),
          });
          settle(next.input.topicKey, -next.draft.durationMs);
          retryMs.current = RETRY_MS;
          if (unstored.current[0] === next) unstored.current.shift();
          else sent.current.add(next.id);
          await deletePart(next);
        }
      } catch (error) {
        setFailed(true);
        // En afvisning fra api'en går ikke over af at prøve igen; den venter på retry.
        if (transient(error)) {
          retryTimer.current = setTimeout(() => void send(), retryMs.current);
          retryMs.current = Math.min(retryMs.current * 2, MAX_RETRY_MS);
        }
      } finally {
        sending.current = null;
      }
    })();
    return sending.current;
  }

  // Dele, der ikke blev sendt sidst, sendes, når skærmen åbnes, og når appen
  // kommer tilbage i forgrunden, hvor nettet ofte er tilbage.
  useEffect(() => {
    void send();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void send();
    });
    return () => {
      subscription.remove();
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
    // Kun når skærmen åbnes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, bookId]);

  async function add(key: DraftKey, draft: Draft, input: PartInput) {
    settle(input.topicKey, draft.durationMs);
    const stored = await savePart(key, draft, input);
    if (!stored) unstored.current.push({ id: draft.id, draft, input });
    // Sendes der allerede, tager den løkke også den nye del.
    if (sending.current) await sending.current;
    return send();
  }

  return {
    add,
    failed,
    pendingMs: (topicKey: string) => pending[topicKey] ?? 0,
    retry: () => void send(),
    sending: save.isPending,
  };
}
