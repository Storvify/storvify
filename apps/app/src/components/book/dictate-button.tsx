import { useDictate } from '@storvify/api-client';
import { useEffect } from 'react';
import { useI18n } from '../../i18n/i18n';
import { useRecorder } from '../../lib/use-recorder';
import { MicIcon } from '../icons';
import { SoundWave } from '../player/active-player';

export type DictateState = 'idle' | 'recording' | 'writing';

/**
 * Diktering i skriv-svaret (docs/BOOK_PIPELINE.md, "Diktering"). Et tryk
 * starter mikrofonen, et tryk mere stopper den, og api'en skriver det sagte
 * ned med Scribe. Teksten gives til onText, så feltet sætter den ind ved
 * markøren. Lyden bliver i hukommelsen og gemmes ikke som kladde; fejler
 * nedskrivningen, beholdes den, så "Prøv igen" ikke kræver, at man taler igen.
 */
export function DictateButton({
  bookId,
  onText,
  onState,
}: {
  bookId: string;
  onText: (text: string) => void;
  // Så feltet og "Gem" kan låses, mens der optages og skrives ned.
  onState: (state: DictateState) => void;
}) {
  const { t } = useI18n();
  const recorder = useRecorder();
  const dictate = useDictate(bookId);
  const recording = recorder.recording;
  const state: DictateState =
    recorder.state === 'recording' ? 'recording' : dictate.isPending ? 'writing' : 'idle';

  useEffect(() => onState(state), [onState, state]);

  // Bliver mikrofonen væk (micLost), holder optageren pause. En diktering er
  // kort og har ingen "Fortsæt", så den stoppes, og det sagte skrives ned.
  useEffect(() => {
    if (recorder.state === 'paused') recorder.stop();
    // stop skifter identitet ved hver render; kun et skift til pause tæller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorder.state]);

  // Både "Stop" og loftet på optagelsen ender her.
  useEffect(() => {
    if (recording) send();
    // send skifter identitet ved hver render; kun en ny optagelse skal sendes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording]);

  function send() {
    if (!recording) return;
    dictate.mutate(
      { input: { durationMs: Math.max(1, recording.durationMs) }, audio: recording.blob },
      {
        onSuccess: ({ text }) => {
          recorder.reset();
          if (text) onText(text);
        },
      },
    );
  }

  const label =
    state === 'recording'
      ? 'interview.dictateStop'
      : state === 'writing'
        ? 'interview.dictating'
        : 'interview.dictate';

  const error = recorder.error
    ? t(recorder.error === 'denied' ? 'interview.dictateDenied' : 'interview.dictateMicFailed')
    : dictate.isError
      ? // Uden net er det det, brugeren kan gøre noget ved; ellers er det os.
        t(navigator.onLine ? 'interview.dictateError' : 'interview.dictateOffline')
      : recorder.micLost && state === 'writing'
        ? t('interview.dictateMicLost')
        : null;

  return (
    <>
      {error && (
        <div
          role="alert"
          className="alert alert-error alert-soft order-first flex basis-full items-center justify-between gap-3 text-[15px]"
        >
          <span>{error}</span>
          {dictate.isError && recording && (
            <button type="button" onClick={send} className="btn btn-sm shrink-0">
              {t('interview.retry')}
            </button>
          )}
        </div>
      )}
      {/* Mobil: kun mikrofonen. Desktop: en pille med tekst. Under optagelsen
          står lydbølgen i knappen, og et tryk stopper. */}
      <button
        type="button"
        onClick={() => (state === 'recording' ? recorder.stop() : void recorder.start())}
        disabled={state === 'writing'}
        aria-label={t(label)}
        title={t(label)}
        className="btn btn-circle border-0 bg-base-200 hover:bg-base-300 sm:w-auto sm:rounded-full sm:px-5"
      >
        {state === 'recording' ? (
          <SoundWave playing className="h-5" />
        ) : state === 'writing' ? (
          <span className="loading loading-spinner loading-sm" />
        ) : (
          <MicIcon className="size-5" />
        )}
        <span className="max-sm:hidden">{t(label)}</span>
      </button>
    </>
  );
}
