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
import { MicIcon, TypeIcon, XIcon } from '../../components/icons';
import { RecordingPanel } from '../../components/recording/recording-panel';
import { StartFactsButton } from '../../components/book/start-facts-button';
import { useI18n } from '../../i18n/i18n';
import { deleteTextDraft, loadTextDraft, saveTextDraft } from '../../lib/text-draft';
import { useRecorder } from '../../lib/use-recorder';

// Fortæl frit (docs/STORY_FLOW.md): ingen emner, kun minder. Øverst hvor meget
// der er fortalt i forhold til minimum, så listen over minder og en stor
// optageknap fast nederst. Et minde gemmes som et svar uden emne.
export function Memories() {
  const { id = '' } = useParams();
  const { data: book, isPending, error } = useBook(id);
  const memories = useBookMemories(id);

  if (isPending || memories.isPending) return null;
  if (error || memories.error) return <Navigate to="/" replace />;
  // En færdig bog viser ikke sin konstruktion igen.
  if (!book.flow.includes('memories') || book.setupStep || book.progress.stage === 'ready') {
    return <Navigate to={`/books/${id}`} replace />;
  }
  return <MemoriesScreen id={id} bookId={book.id} data={memories.data} />;
}

type Mode = 'voice' | 'text';

const IDEAS = ['memories.idea.1', 'memories.idea.2', 'memories.idea.3'] as const;

function MemoriesScreen({ id, bookId, data }: { id: string; bookId: string; data: BookMemories }) {
  const { t, locale } = useI18n();
  const session = useOutletContext<Session>();
  // Fortæl frit har ingen emner, så den skrevne kladde ligger under ét fast navn.
  const draftKey = { userId: session.user.id, bookId, topicKey: 'memories' };
  const [mode, setMode] = useState<Mode>('voice');
  const [text, setText] = useState('');
  const recorder = useRecorder();
  const saveAudio = useSaveAudioAnswer(id);
  const saveText = useSaveTextAnswer(id);
  const saving = saveAudio.isPending || saveText.isPending;
  const saveFailed = saveAudio.isError || saveText.isError;
  const recording = recorder.state;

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

  function reset() {
    recorder.reset();
    setText('');
    saveAudio.reset();
    saveText.reset();
  }
  // Svaret på et spørgsmål er et almindeligt minde; spørgsmålet er så besvaret.
  function saved() {
    if (asked) updateGap.mutate({ questionId: asked.id, input: { status: 'answered' } });
    setAsked(null);
    reset();
  }
  function save() {
    if (mode === 'text') {
      saveText.mutate(
        { text },
        {
          onSuccess: () => {
            deleteTextDraft(draftKey);
            saved();
          },
        },
      );
    } else if (recorder.recording) {
      const { blob, durationMs } = recorder.recording;
      saveAudio.mutate({ input: { durationMs }, audio: blob }, { onSuccess: saved });
    }
  }
  // Den skrevne tekst bliver liggende som kladde (lib/text-draft.ts) og står
  // der igen, når man skifter tilbage til at skrive.
  function switchMode(next: Mode) {
    reset();
    setMode(next);
    if (next === 'text') setText(loadTextDraft(draftKey));
  }
  function write(value: string) {
    setText(value);
    saveTextDraft(draftKey, value);
  }

  return (
    <div className="min-h-dvh">
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 sm:px-8">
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
                    className={`rounded-box border bg-base-100 p-4 ${asked?.id === question.id ? 'border-primary' : 'border-base-300'}`}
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

          {data.memories.length === 0 ? (
            <div className="mt-6 rounded-box bg-base-200 p-5">
              <p className="text-[15px] font-medium">{t('memories.ideasTitle')}</p>
              <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-[17px] leading-snug">
                {IDEAS.map((key) => (
                  <li key={key}>{t(key)}</li>
                ))}
              </ul>
            </div>
          ) : (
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

          {mode === 'text' && (
            <fieldset className="fieldset mt-8">
              <label className="label text-[15px]" htmlFor="memory">
                {t('memories.textLabel')}
              </label>
              <textarea
                id="memory"
                value={text}
                onChange={(event) => write(event.target.value)}
                placeholder={t('memories.textPlaceholder')}
                className="textarea h-48 w-full text-[17px] leading-relaxed"
              />
            </fieldset>
          )}
        </section>

        {/* Som i interviewet står handlingerne fast nederst, og under optagelsen
            viser feltet bølgen. */}
        <div className={`sticky bottom-0 -mx-4 mt-8 flex flex-col items-center gap-3 bg-base-100 px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8 ${FADE_ABOVE}`}>
          {(recorder.error || saveFailed) && (
            <div role="alert" className="alert alert-error alert-soft w-full text-[15px]">
              {t(
                saveFailed
                  ? 'memories.saveError'
                  : recorder.error === 'denied'
                    ? 'interview.micDenied'
                    : 'interview.micFailed',
              )}
            </div>
          )}

          {mode === 'voice' && recording === 'recording' && (
            <RecordingPanel
              analyser={recorder.analyser}
              time={formatTime(recorder.seconds)}
              onStop={() => recorder.stop()}
            />
          )}

          {mode === 'voice' && recording === 'idle' && (
            <>
              <p className="flex min-h-6 items-center text-center text-[15px] sv-muted">
                {asked ? asked.text : t('memories.record')}
              </p>
              <button
                type="button"
                onClick={() => void recorder.start()}
                aria-label={t('memories.record')}
                className="btn btn-primary btn-circle size-20"
              >
                <MicIcon className="size-8" />
              </button>
              <button
                type="button"
                onClick={() => switchMode('text')}
                className="btn btn-ghost w-full text-base font-medium"
              >
                {t('interview.writeInstead')}
              </button>
            </>
          )}

          {mode === 'voice' && recording === 'recorded' && (
            <>
              <p className="text-[15px]" aria-live="polite">
                {t('memories.recorded')}{' '}
                <span className="tabular-nums sv-muted">{formatTime(recorder.seconds)}</span>
              </p>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="btn btn-primary btn-lg w-full text-lg font-medium"
              >
                {saving && <span className="loading loading-spinner loading-sm" />}
                {t(saving ? 'interview.saving' : 'memories.save')}
              </button>
              <button
                type="button"
                onClick={reset}
                disabled={saving}
                className="btn btn-ghost w-full text-base font-medium"
              >
                {t('interview.redo')}
              </button>
            </>
          )}

          {mode === 'text' && (
            <>
              <button
                type="button"
                onClick={save}
                disabled={!text.trim() || saving}
                className="btn btn-primary btn-lg w-full text-lg font-medium"
              >
                {saving && <span className="loading loading-spinner loading-sm" />}
                {t(saving ? 'interview.saving' : 'memories.save')}
              </button>
              <button
                type="button"
                onClick={() => switchMode('voice')}
                disabled={saving}
                className="btn btn-ghost w-full text-base font-medium"
              >
                {t('interview.speakInstead')}
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function formatTime(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}
