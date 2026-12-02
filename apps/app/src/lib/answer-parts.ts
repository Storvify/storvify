import { useSaveAudioAnswer } from '@storvify/api-client';
import { useEffect, useRef, useState } from 'react';
import { deletePart, loadParts, savePart, type Draft, type DraftKey, type Part, type PartInput } from './answer-draft';

/**
 * Sender delene af en lang optagelse (useRecorder med onPart) som svar, mens
 * man taler videre. En del lægges først på enheden (answer-draft.ts) og
 * slettes dér, når api'en har den. Fejler det, bliver den liggende, og så
 * sendes den igen med retry, eller næste gang siden åbnes. Api'en gemmer den
 * samme lyd én gang, så en del, der sendes to gange, bliver ét svar.
 */
export function useAnswerParts(id: string, userId: string, bookId: string) {
  const save = useSaveAudioAnswer(id);
  const [failed, setFailed] = useState(false);
  // Dele, der ikke kunne lægges på enheden, fx med fuldt lager.
  const unstored = useRef<Part[]>([]);
  const sending = useRef<Promise<void> | null>(null);
  // Sendte dele, så en del, der ikke kan slettes fra enheden, ikke sendes igen og igen.
  const sent = useRef(new Set<string>());
  // Længden af dele, der er lagt til, men endnu ikke står i svarene, pr. emne,
  // så ringen om "Færdig" tæller dem med, mens de sendes.
  const [pending, setPending] = useState<Record<string, number>>({});
  const settle = (topicKey: string | undefined, ms: number) =>
    topicKey && setPending((all) => ({ ...all, [topicKey]: Math.max(0, (all[topicKey] ?? 0) + ms) }));

  // Én ad gangen og i rækkefølge, så delene bliver svar i den orden, de blev sagt.
  function send(): Promise<void> {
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
            audio: next.draft.blob,
          });
          // Svarene er hentet igen, når mutateAsync er færdig (useSaveAudioAnswer).
          settle(next.input.topicKey, -next.draft.durationMs);
          if (unstored.current[0] === next) unstored.current.shift();
          else {
            sent.current.add(next.id);
            await deletePart(next.id);
          }
        }
      } catch {
        setFailed(true);
      } finally {
        sending.current = null;
      }
    })();
    return sending.current;
  }

  // Dele, der ikke blev sendt sidst, sendes, når siden åbnes.
  useEffect(() => {
    void send();
    // Kun når siden åbnes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, bookId]);

  async function add(key: DraftKey, draft: Draft, input: PartInput) {
    settle(input.topicKey, draft.durationMs);
    const stored = await savePart(key, draft, input);
    if (!stored) unstored.current.push({ id: '', draft, input });
    // Sendes der allerede, tager den løkke også den nye del.
    if (sending.current) await sending.current;
    return send();
  }

  return { add, failed, pendingMs: (topicKey: string) => pending[topicKey] ?? 0, retry: () => void send(), sending: save.isPending };
}
