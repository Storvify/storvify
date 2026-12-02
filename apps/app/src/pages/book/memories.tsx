import {
  useBook,
  useBookGaps,
  useBookMemories,
  useSaveAudioAnswer,
  useSaveTextAnswer,
  useStartGaps,
  useUpdateGap,
} from '@storvify/api-client';
import type { BookMemories, GapQuestion } from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { Link, Navigate, useOutletContext, useParams } from 'react-router';
import { FADE_ABOVE } from '../../components/book/flow';
import { KeyboardIcon, MicIcon, ShuffleIcon, TypeIcon, XIcon } from '../../components/icons';
import { RecordingCard } from '../../components/recording/recording-card';
import { MicLostDialog } from '../../components/recording/mic-lost-dialog';
import { StartFactsButton } from '../../components/book/start-facts-button';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { loadDraft } from '../../lib/answer-draft';
import { useAnswerParts } from '../../lib/answer-parts';
import { deleteTextDraft, loadTextDraft, saveTextDraft } from '../../lib/text-draft';
import { useRecorder, type Recording } from '../../lib/use-recorder';

// Fortæl frit (docs/STORY_FLOW.md): ingen emner, kun minder. Øverst hvor meget
// der er fortalt i forhold til minimum, så en idé og listen over minder, og
// nederst samme bund som interviewet: mikrofonen og "Skriv". Et minde gemmes
// som et svar uden emne.
export function Memories() {
  const { id = '' } = useParams();
  const { data: book, isPending, error } = useBook(id);
  const memories = useBookMemories(id);

  if (isPending || memories.isPending) return <LoadingScreen />;
  if (error || memories.error) return <Navigate to="/" replace />;
  // En færdig bog viser ikke sin konstruktion igen.
  if (!book.flow.includes('memories') || book.setupStep || book.progress.stage === 'ready') {
    return <Navigate to={`/books/${id}`} replace />;
  }
  return <MemoriesScreen id={id} bookId={book.id} data={memories.data} />;
}

// Idéer at fortælle ud fra, én ad gangen. Efter hvert minde står den næste.
const IDEAS = [
  'memories.idea.1',
  'memories.idea.2',
  'memories.idea.3',
  'memories.idea.4',
  'memories.idea.5',
  'memories.idea.6',
  'memories.idea.7',
  'memories.idea.8',
  'memories.idea.9',
  'memories.idea.10',
  'memories.idea.11',
  'memories.idea.12',
] as const;

function MemoriesScreen({ id, bookId, data }: { id: string; bookId: string; data: BookMemories }) {
  const { t, locale } = useI18n();
  const session = useOutletContext<Session>();
  // Fortæl frit har ingen emner, så kladden (den skrevne og den optagede) ligger
  // under ét fast navn.
  const draftKey = { userId: session.user.id, bookId, topicKey: 'memories' };
  // Den skrevne tekst ligger som kladde (lib/text-draft.ts), så den står der
  // igen næste gang.
  const [text, setText] = useState(() => loadTextDraft(draftKey));
  const recorder = useRecorder();
  const saveAudio = useSaveAudioAnswer(id);
  // Delene af en lang optagelse gemmes som minder, mens man taler videre.
  const parts = useAnswerParts(id, session.user.id, bookId);
  const saveText = useSaveTextAnswer(id);
  const recording = recorder.state;
  // "Skriv" skifter bunden fra mikrofonen til et tekstfelt på samme plads.
  const [writing, setWriting] = useState(false);

  const minutes = Math.floor(data.minutes);
  const enough = data.minutes >= data.minimumMinutes;

  // Luk hullerne (docs/BOOK_PIPELINE.md, fase 1b): når der er fortalt nok,
  // foreslår AI'en få spørgsmål om det, der kun er nævnt i forbifarten. De
  // søges én gang af sig selv; api'en afviser, mens et minde skrives ned, og
  // så prøves der igen, næste gang minderne ændrer sig.
  const gaps = useBookGaps(id);
  const startGaps = useStartGaps(id);
  const updateGap = useUpdateGap(id);
  const gapsStatus = gaps.data?.status;
  const startGapsOnce = startGaps.mutate;
  useEffect(() => {
    if (enough && gapsStatus === null) startGapsOnce();
  }, [enough, gapsStatus, data.minutes, startGapsOnce]);
  const openQuestions = (gaps.data?.questions ?? []).filter((q) => q.status === 'open');
  // Spørgsmålet, det næste minde svarer på.
  const [asked, setAsked] = useState<GapQuestion | null>(null);
  const percent = Math.min(100, Math.round((100 * data.minutes) / data.minimumMinutes));
  // "En anden idé" springer videre; antallet af minder gør det af sig selv.
  const [skippedIdeas, setSkippedIdeas] = useState(0);
  const idea = IDEAS[(data.memories.length + skippedIdeas) % IDEAS.length]!;

  // Lyden skrives som kladde på enheden, mens der optages
  // (lib/answer-draft.ts), så den overlever, at siden lukkes. Ligger der en,
  // hentes den ind som en færdig optagelse, der kan gemmes eller optages forfra.
  useEffect(() => {
    let active = true;
    const key = { userId: session.user.id, bookId, topicKey: 'memories' };
    void loadDraft(key).then((saved) => {
      if (active && saved) recorder.restore(saved, key);
    });
    return () => {
      active = false;
    };
    // recorder skifter identitet ved hver render; restore ser selv på optagerens tilstand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.user.id, bookId]);
  function startRecording() {
    void recorder.start(draftKey, { onPart: (part) => void parts.add(draftKey, part, {}) });
  }

  function reset() {
    recorder.reset();
    saveAudio.reset();
    saveText.reset();
  }
  // Svaret på et spørgsmål er et almindeligt minde; spørgsmålet er så besvaret.
  function saved() {
    if (asked) updateGap.mutate({ questionId: asked.id, input: { status: 'answered' } });
    setAsked(null);
    reset();
  }
  function saveRecording({ blob, durationMs }: Recording) {
    saveAudio.mutate({ input: { durationMs }, audio: blob }, { onSuccess: saved });
  }
  function saveWritten() {
    saveText.mutate(
      { text },
      {
        onSuccess: () => {
          deleteTextDraft(draftKey);
          setText('');
          setWriting(false);
          saved();
        },
      },
    );
  }
  function write(value: string) {
    setText(value);
    saveTextDraft(draftKey, value);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 sm:px-8">
        {/* Headeren står fast øverst, så "Gem og luk" altid kan nås. */}
        <div className="sticky top-0 z-20 -mx-4 flex items-center bg-base-100 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 sm:-mx-8 sm:px-8">
          <Link to="/" className="btn btn-ghost -ml-3 gap-1.5 px-3 text-[15px] font-medium">
            <XIcon className="size-5" />
            {t('interview.close')}
          </Link>
        </div>

        <section className="sv-step-in mt-8 flex flex-1 flex-col lg:mt-14">
          <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">
            {t('memories.title')}
          </h1>
          <p className="mt-3 text-[17px] leading-relaxed sv-muted">{t('memories.lead')}</p>

          {/* Bogen er sendt tilbage fra faktatrinnet (volapyk-tjekket,
              docs/BOOK_PIPELINE.md): de markerede minder står i listen. */}
          {data.memories.some((memory) => memory.unclear) && (
            <section
              aria-labelledby="unclear"
              aria-live="polite"
              className="mt-6 rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-6"
            >
              <h2 id="unclear" className="text-xl font-bold leading-snug">
                {t('unclear.title')}
              </h2>
              <p className="mt-1.5 text-[15px] leading-relaxed sv-muted">
                {t('memories.unclearLead')}
              </p>
            </section>
          )}

          <div className="card mt-6 border border-base-300 bg-base-200">
            <div className="card-body gap-0 p-5">
              <p className="text-lg font-bold">
                {t('memories.minutes', { minutes, minimum: data.minimumMinutes })}
              </p>
              <progress
                className="progress mt-3 w-full"
                value={percent}
                max={100}
                aria-label={t('memories.minutes', { minutes, minimum: data.minimumMinutes })}
              />
              <p className="mt-2.5 text-[15px] sv-muted">
                {t(enough ? 'memories.enough' : 'memories.notEnough', {
                  minimum: data.minimumMinutes,
                })}
              </p>
              {enough && (
                <div className="mt-4 flex flex-col gap-2">
                  <StartFactsButton id={id} />
                </div>
              )}
            </div>
          </div>

          {enough && gapsStatus === 'finding' && (
            <p className="mt-6 flex items-center gap-3 text-[15px] sv-muted" aria-live="polite">
              <span className="loading loading-spinner loading-sm" />
              {t('memories.gapsFinding')}
            </p>
          )}
          {enough && openQuestions.length > 0 && (
            <section aria-labelledby="memory-gaps" className="mt-6 rounded-box bg-base-200 p-5">
              <h2 id="memory-gaps" className="text-[17px] font-bold">
                {t('memories.gapsTitle')}
              </h2>
              <p className="mt-1 text-[15px] sv-muted">{t('memories.gapsLead')}</p>
              <ul className="mt-4 flex flex-col gap-3">
                {openQuestions.map((question) => (
                  <li
                    key={question.id}
                    className={`rounded-box border bg-base-100 p-4 ${asked?.id === question.id ? 'border-selected' : 'border-base-300'}`}
                  >
                    <p className="text-[17px] leading-snug">{question.text}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setAsked(asked?.id === question.id ? null : question)}
                        aria-pressed={asked?.id === question.id}
                        className="btn btn-primary btn-sm text-[15px] font-medium"
                      >
                        {t(asked?.id === question.id ? 'memories.gapsChosen' : 'memories.gapsTell')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (asked?.id === question.id) setAsked(null);
                          updateGap.mutate({ questionId: question.id, input: { status: 'skipped' } });
                        }}
                        disabled={updateGap.isPending}
                        className="btn btn-ghost btn-sm text-[15px] font-medium"
                      >
                        {t('memories.gapsSkip')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Én idé ad gangen, også når der er minder. Spørgsmålene fra "Luk
              hullerne" bygger på det, der er fortalt, så de går forud. */}
          {openQuestions.length === 0 && (
            <div className="mt-6 rounded-box bg-base-200 p-5">
              <p className="text-[15px] font-medium">{t('memories.ideasTitle')}</p>
              <p className="mt-2 text-[17px] leading-snug" aria-live="polite">
                {t(idea)}
              </p>
              <button
                type="button"
                onClick={() => setSkippedIdeas((n) => n + 1)}
                className="btn btn-ghost btn-sm -ml-3 mt-2 gap-1.5 text-[15px] font-medium"
              >
                <ShuffleIcon className="size-4" />
                {t('memories.ideaNext')}
              </button>
            </div>
          )}

          {data.memories.length > 0 && (
            <ul className="mt-6 flex flex-col rounded-box border border-base-300 px-4 py-1">
              {data.memories.map((memory, i) => (
                <li
                  key={memory.id}
                  className="flex items-center gap-3 border-b border-base-300 py-3 last:border-b-0"
                >
                  {memory.kind === 'voice' ? (
                    <MicIcon className="size-5 sv-muted" />
                  ) : (
                    <TypeIcon className="size-5 sv-muted" />
                  )}
                  <span className="flex-1 text-base">
                    {t('memories.item', { number: data.memories.length - i })}
                    {memory.unclear && (
                      <span className="text-sm font-medium text-error">
                        {' · '}
                        {t('answers.unclearShort')}
                      </span>
                    )}
                  </span>
                  <span className="text-sm sv-muted">
                    {new Date(memory.createdAt).toLocaleDateString(locale, {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}

        </section>
      </main>

      {/* Bunden som i interviewet: fast nederst på en sandfarvet bund, med
          mikrofonen i midten og "Skriv" til højre. Under optagelsen står
          samme kort som i interviewet (pause, fortsæt, forfra og gem), og
          "Skriv" skifter bunden til et tekstfelt på samme plads. Er et
          spørgsmål fra "Luk hullerne" valgt, står det over, og mindet svarer
          på det. */}
      <div
        className={`sticky bottom-0 mt-10 border-t border-base-300 bg-base-200 pb-[max(1.5rem,env(safe-area-inset-bottom))] ${FADE_ABOVE}`}
      >
        <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-3 px-4 pt-5 sm:px-8">
          {recorder.micLost && <MicLostDialog onClose={recorder.dismissMicLost} />}
          {(recorder.error || saveAudio.isError) && (
            <div role="alert" className="alert alert-error alert-soft w-full text-[15px]">
              {t(
                saveAudio.isError
                  ? 'memories.saveError'
                  : recorder.error === 'denied'
                    ? 'interview.micDenied'
                    : 'interview.micFailed',
              )}
            </div>
          )}

          {parts.failed && (
            <div role="alert" className="alert alert-error alert-soft w-full text-[15px]">
              <span>{t('interview.draftPartError')}</span>
              <button type="button" onClick={parts.retry} className="btn btn-sm">
                {t('interview.retry')}
              </button>
            </div>
          )}

          {asked && recording === 'idle' && !writing && (
            <p className="text-center text-[17px] font-medium leading-snug">{asked.text}</p>
          )}

          {(recording === 'recording' || recording === 'paused') && (
            <RecordingCard
              analyser={recorder.analyser}
              seconds={recorder.seconds}
              paused={recording === 'paused'}
              onPause={recorder.pause}
              onResume={recorder.resume}
              onRestart={recorder.discard}
              // "Gem minde" stopper optagelsen og gemmer lyden, når den er klar.
              onFinish={() => recorder.stop(saveRecording)}
              finishLabel={t('memories.save')}
            />
          )}

          {recording === 'idle' && !writing && (
            <div className="grid w-full max-w-sm grid-cols-[1fr_auto_1fr] items-start justify-items-center">
              <span />
              <button type="button" onClick={startRecording} className={`${SLOT} gap-3`}>
                <span className="flex size-[88px] items-center justify-center rounded-full bg-accent text-accent-content shadow-[0_12px_30px_-12px_rgba(24,216,182,0.8)] transition group-hover:brightness-95 group-active:scale-95 lg:size-24">
                  <MicIcon className="size-9 lg:size-10" />
                </span>
                <span className="text-[19px] font-medium">{t('interview.record')}</span>
              </button>
              <button
                type="button"
                onClick={() => setWriting(true)}
                aria-label={t('interview.writeInstead')}
                className={`${SLOT} ${SIDE_SLOT}`}
              >
                <span className={SIDE_CIRCLE}>
                  <KeyboardIcon className="size-5" />
                </span>
                <span className="text-[13px] font-medium sv-muted">{t('interview.write')}</span>
              </button>
            </div>
          )}

          {recording === 'idle' && writing && (
            <WriteMemory
              question={asked?.text ?? t('memories.textLabel')}
              text={text}
              onChange={write}
              saving={saveText.isPending}
              failed={saveText.isError}
              onSpeak={() => setWriting(false)}
              onSave={saveWritten}
            />
          )}

          {/* Lyden gemmes af sig selv efter "Gem minde". Fejler det, eller
              stoppede optagelsen ved loftet, kan man gemme eller optage forfra. */}
          {recording === 'recorded' && (
            <div className="flex w-full flex-col items-center gap-3 py-2" aria-live="polite">
              {saveAudio.isPending ? (
                <p className="flex items-center gap-2 text-[17px]">
                  <span className="loading loading-spinner loading-sm" />
                  {t('interview.saving')}
                </p>
              ) : (
                <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
                  <button type="button" onClick={reset} className="btn btn-ghost btn-lg text-base font-medium">
                    {t('interview.redo')}
                  </button>
                  <button
                    type="button"
                    onClick={() => recorder.recording && saveRecording(recorder.recording)}
                    className="btn btn-primary btn-lg rounded-full px-10 text-lg font-medium"
                  >
                    {t('memories.save')}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Pladserne i bunden, som i interviewet (pages/book/interview.tsx): hver plads
// er ét trykfelt med cirklen og teksten under den, og "Skriv" er mindre og står
// ud for mikrofonens midte.
const SLOT =
  'group flex flex-col items-center rounded-2xl px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content';
const SIDE_SLOT = 'mt-5 gap-1.5 lg:mt-6';
const SIDE_CIRCLE =
  'relative flex size-12 items-center justify-center rounded-full border border-base-300 bg-base-100 transition-colors group-hover:border-base-content/20 group-active:scale-95';

// Bunden, når man skriver et minde i stedet for at tale: samme plads og farver
// som WriteCard i interviewet (sv-recorder: bordeaux i lys, appens flade i
// mørk). Teksten ligger som kladde (lib/text-draft.ts), så den står der igen.
function WriteMemory({
  question,
  text,
  onChange,
  saving,
  failed,
  onSpeak,
  onSave,
}: {
  question: string;
  text: string;
  onChange: (text: string) => void;
  saving: boolean;
  failed: boolean;
  // Tilbage til mikrofonen. Kladden bliver liggende.
  onSpeak: () => void;
  onSave: () => void;
}) {
  const { t } = useI18n();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
      className="sv-recorder flex w-full flex-col gap-4 rounded-3xl bg-primary px-5 py-5 text-primary-content sm:px-6"
    >
      <p id="memory-question" className="text-[17px] font-bold leading-snug">
        {question}
      </p>
      {failed && (
        <div role="alert" className="alert alert-error text-[15px]">
          {t('memories.saveError')}
        </div>
      )}
      <label className="textarea block h-auto min-h-0 w-full rounded-xl border-0 bg-base-100 px-4 py-3 text-base-content">
        <span className="sr-only">{t('memories.textLabel')}</span>
        <textarea
          autoFocus
          aria-describedby="memory-question"
          // Låst mens mindet gemmes, så det gemte er det, der står i feltet.
          readOnly={saving}
          value={text}
          onChange={(event) => onChange(event.target.value)}
          placeholder={t('memories.textPlaceholder')}
          className="block min-h-[3lh] max-h-[5lh] w-full resize-none bg-transparent text-[17px] leading-relaxed outline-none [field-sizing:content] read-only:opacity-60 sm:max-h-[10lh] sm:min-h-[4lh]"
        />
      </label>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onSpeak}
          disabled={saving}
          className="btn btn-ghost rounded-full text-base font-medium text-primary-content hover:bg-primary-content/10"
        >
          <MicIcon className="size-5" />
          {t('interview.speakInstead')}
        </button>
        <button
          type="submit"
          disabled={!text.trim() || saving}
          className="btn rounded-full border-0 bg-primary-content px-8 text-base font-bold text-primary"
        >
          {saving && <span className="loading loading-spinner loading-sm" />}
          {t('memories.save')}
        </button>
      </div>
    </form>
  );
}
