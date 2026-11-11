import {
  useBook,
  useBookStory,
  useSaveAudioAnswer,
  useSaveTextAnswer,
  useStartFacts,
} from '@storvify/api-client';
import type { BookStory } from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { FLOW_WIDTH } from '../../components/book/flow';
import { CheckIcon, HelpIcon, KeyboardIcon, MicIcon, XIcon } from '../../components/icons';
import { guideSeen, InterviewGuide } from '../../components/book/interview-guide';
import { RecordingCard } from '../../components/recording/recording-card';
import { useI18n } from '../../i18n/i18n';
import { useRecorder, type Recording } from '../../lib/use-recorder';

// Interviewet i fuld skærm (designet "Ny: interviewet som ét flow" i
// Start/StoryFlow, I2-I5). Ét emne ad gangen: spørgsmålet stort, emnets ledende
// spørgsmål som en tjekliste og mikrofonen fast i bunden, med "Skriv i stedet"
// som andet valg for dette spørgsmål. Under optagelsen viser et mørkt kort tid
// og bølge; på pause vælger man forfra, fortsæt eller færdig, og "Færdig med
// svaret" gemmer og går videre. Første gang åbner mini-guiden oven på skærmen,
// og hjælpeknappen øverst åbner den igen. Designets I4 (ret det skrevne lige
// efter optagelsen) venter på transskriptionen og er ikke bygget.
export function Interview() {
  const { id = '' } = useParams();
  const { locale } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const story = useBookStory(id, locale);

  if (isPending || story.isPending) return null;
  if (error || story.error) return <Navigate to="/" replace />;
  // Fortæl frit har ingen emner; den bog hører til sine minder. En færdig bog
  // viser ikke sin konstruktion igen.
  if (book.setupStep || book.flow.includes('memories') || book.progress.stage === 'ready') {
    return <Navigate to={`/books/${id}`} replace />;
  }
  return (
    <InterviewScreen id={id} topics={story.data.topics} answerCount={story.data.answerCount} />
  );
}

type Mode = 'voice' | 'text';

function InterviewScreen({
  id,
  topics,
  answerCount,
}: {
  id: string;
  topics: BookStory['topics'];
  answerCount: number;
}) {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  // Fra "Dine svar" åbnes et bestemt emne (?topic=), ellers det første uden svar.
  const fromParam = topics.findIndex((topic) => topic.key === params.get('topic'));
  const firstOpen = topics.findIndex((topic) => topic.status !== 'done');
  const [index, setIndex] = useState(
    fromParam !== -1 ? fromParam : firstOpen === -1 ? topics.length : firstOpen,
  );
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'text' ? 'text' : 'voice');
  const [text, setText] = useState('');
  const [checked, setChecked] = useState<number[]>([]);
  const recorder = useRecorder();
  const recording = recorder.state;
  const seconds = recorder.seconds;
  const saveAudio = useSaveAudioAnswer(id);
  const saveText = useSaveTextAnswer(id);
  const saving = saveAudio.isPending || saveText.isPending;
  const saveFailed = saveAudio.isError || saveText.isError;

  // Guiden åbner af sig selv, første gang man skal fortælle (endnu ingen svar og
  // aldrig lukket på denne enhed). Ref'en holder den til én gang pr. besøg:
  // setParams skifter identitet ved hvert skift i URL'en.
  const guideShown = useRef(false);
  useEffect(() => {
    if (guideShown.current || answerCount > 0 || guideSeen()) return;
    guideShown.current = true;
    setParams({ guide: '1' }, { replace: true });
  }, [answerCount, setParams]);

  const topic = topics[index];

  function reset() {
    recorder.reset();
    setText('');
    saveAudio.reset();
    saveText.reset();
  }
  // Næste spørgsmål starter igen med mikrofonen.
  function next() {
    reset();
    setChecked([]);
    setMode('voice');
    setIndex((i) => i + 1);
  }
  function save() {
    if (!topic) return;
    if (mode === 'text') {
      saveText.mutate({ topicKey: topic.key, text }, { onSuccess: next });
    } else if (recorder.recording) {
      saveRecording(recorder.recording);
    }
  }
  function saveRecording({ blob, durationMs }: Recording) {
    if (!topic) return;
    saveAudio.mutate({ input: { topicKey: topic.key, durationMs }, audio: blob }, { onSuccess: next });
  }
  function switchMode(next: Mode) {
    reset();
    setMode(next);
  }

  const done = topics.filter((item) => item.status === 'done').length;

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Headeren står fast øverst, så "Gem og luk" altid kan nås. */}
      <header className="sticky top-0 z-20 bg-base-100 pt-[env(safe-area-inset-top)]">
        <div className={`mx-auto flex h-16 items-center gap-3 px-4 sm:px-8 lg:px-12 ${FLOW_WIDTH}`}>
          <Link
            to={`/books/${id}/story`}
            aria-label={t('interview.close')}
            className="btn btn-ghost -ml-3 gap-1.5 px-3 text-[15px] font-medium"
          >
            <XIcon className="size-5" />
            <span className="max-sm:hidden">{t('interview.close')}</span>
          </Link>
          <div className="flex flex-1 justify-center">
            {topic && (
              <span className="rounded-full border border-base-300 bg-base-200 px-4 py-1.5 text-[15px] font-medium">
                <span className="max-sm:hidden">{topic.title} · </span>
                {t(
                  'interview.topic',
                  { current: index + 1, total: topics.length },
                )}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setParams({ guide: '1' }, { replace: true })}
            aria-label={t('interview.howItWorks')}
            title={t('interview.howItWorks')}
            className="btn btn-circle -mr-1 border-base-300 bg-base-100 sv-muted"
          >
            <HelpIcon className="size-5" />
          </button>
        </div>
      </header>

      <main className={`mx-auto flex w-full flex-1 flex-col px-4 sm:px-8 lg:px-12 ${FLOW_WIDTH}`}>
        {topic ? (
          <section key={topic.key} className="sv-step-in mt-8 flex flex-col lg:mt-14">
            <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">
              {t('interview.question', { topic: lowerFirst(topic.title) })}
            </h1>

            {topic.prompts.length > 0 && (
              <fieldset className="mt-8 flex flex-col gap-4 lg:mt-10">
                <legend className="sv-eyebrow mb-4">{t('interview.promptsTitle')}</legend>
                {topic.prompts.map((prompt, i) => (
                  <label
                    key={prompt}
                    className="flex cursor-pointer items-start gap-3.5 text-[19px] leading-snug"
                  >
                    <input
                      type="checkbox"
                      checked={checked.includes(i)}
                      onChange={(event) =>
                        setChecked((current) =>
                          event.target.checked
                            ? [...current, i]
                            : current.filter((item) => item !== i),
                        )
                      }
                      className="checkbox checkbox-primary mt-0.5"
                    />
                    {prompt}
                  </label>
                ))}
              </fieldset>
            )}
          </section>
        ) : (
          <Finished id={id} topics={done} total={topics.length} answers={answerCount} />
        )}
      </main>

      {/* Handlingerne står fast nederst på en sandfarvet bund, så de kan nås,
          uanset hvor langt svaret er. */}
      {topic && (
        <div className="sticky bottom-0 mt-10 border-t border-base-300 bg-base-200 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className={`mx-auto flex flex-col items-center gap-3 px-4 pt-5 sm:px-8 lg:px-12 ${FLOW_WIDTH}`}>
            {(recorder.error || saveFailed) && (
              <div role="alert" className="alert alert-error alert-soft w-full text-[15px]">
                {t(
                  saveFailed
                    ? 'interview.saveError'
                    : recorder.error === 'denied'
                      ? 'interview.micDenied'
                      : 'interview.micFailed',
                )}
              </div>
            )}

            {mode === 'voice' && (recording === 'recording' || recording === 'paused') && (
              <RecordingCard
                analyser={recorder.analyser}
                time={formatTime(seconds)}
                paused={recording === 'paused'}
                onPause={recorder.pause}
                onResume={recorder.resume}
                onRestart={recorder.discard}
                // "Færdig med svaret" stopper optagelsen og gemmer lyden, når den er klar.
                onFinish={() => recorder.stop(saveRecording)}
              />
            )}

            {mode === 'voice' && recording === 'idle' && (
              <>
                <button
                  type="button"
                  onClick={() => void recorder.start()}
                  aria-label={t('interview.record')}
                  className="btn btn-accent btn-circle size-24 shadow-[0_12px_30px_-12px_rgba(24,216,182,0.8)]"
                >
                  <MicIcon className="size-10" />
                </button>
                <p className="text-[19px] font-medium">{t('interview.record')}</p>
                <button
                  type="button"
                  onClick={() => switchMode('text')}
                  className="btn btn-ghost gap-2 text-base font-medium sv-muted"
                >
                  <KeyboardIcon className="size-5" />
                  {t('interview.writeInstead')}
                </button>
              </>
            )}

            {/* Lyden gemmes af sig selv efter "Færdig med svaret". Fejler det,
                kan man prøve igen eller optage forfra. */}
            {mode === 'voice' && recording === 'recorded' && (
              <div className="flex w-full flex-col items-center gap-3 py-2" aria-live="polite">
                {saving ? (
                  <p className="flex items-center gap-2 text-[17px]">
                    <span className="loading loading-spinner loading-sm" />
                    {t('interview.saving')}
                  </p>
                ) : (
                  <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
                    <button
                      type="button"
                      onClick={reset}
                      className="btn btn-ghost btn-lg text-base font-medium"
                    >
                      {t('interview.redo')}
                    </button>
                    <button
                      type="button"
                      onClick={save}
                      className="btn btn-primary btn-lg rounded-full px-10 text-lg font-medium"
                    >
                      {t('interview.save')}
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode === 'text' && (
              <div className="flex w-full flex-col gap-3">
                <label className="text-[15px] font-bold" htmlFor="answer">
                  {t('interview.answerLabel')}
                </label>
                <textarea
                  id="answer"
                  rows={5}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder={t('interview.answerPlaceholder')}
                  className="textarea w-full rounded-xl border-2 border-primary bg-base-100 px-4 py-3 text-[17px] leading-relaxed"
                />
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={() => switchMode('voice')}
                    disabled={saving}
                    className="btn btn-ghost btn-lg gap-3 rounded-full pl-1.5 text-base font-medium"
                  >
                    <span className="flex size-10 items-center justify-center rounded-full bg-accent text-accent-content">
                      <MicIcon className="size-5" />
                    </span>
                    {t('interview.speakInstead')}
                  </button>
                  <button
                    type="button"
                    onClick={save}
                    disabled={!text.trim() || saving}
                    className="btn btn-primary btn-lg h-[52px] rounded-full px-10 text-lg font-medium"
                  >
                    {saving && <span className="loading loading-spinner loading-sm" />}
                    {t(saving ? 'interview.saving' : 'interview.save')}
                  </button>
                </div>
                <p className="text-sm sv-muted">{t('interview.textOnlyNote')}</p>
              </div>
            )}
          </div>
        </div>
      )}
      <InterviewGuide />
    </div>
  );
}

// Alle emner er fortalt (designet I5): man kan gå svarene igennem først eller
// samle bogen med det samme.
function Finished({
  id,
  topics,
  total,
  answers,
}: {
  id: string;
  topics: number;
  total: number;
  answers: number;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const start = useStartFacts(id);
  return (
    <section className="sv-step-in mx-auto mt-14 flex w-full max-w-2xl flex-col items-center pb-16 text-center lg:mt-20">
      <span className="flex size-20 items-center justify-center rounded-full bg-primary text-primary-content">
        <CheckIcon className="size-10" />
      </span>
      <h1 className="sv-display mt-7 text-[32px] leading-tight lg:text-5xl">{t('interview.done')}</h1>
      <p className="mt-3 text-[17px] leading-relaxed sv-muted lg:text-xl">
        {t('interview.doneLead', { topics, total })}
      </p>
      <p className="mt-1 text-[15px] sv-muted">{t('interview.doneStats', { topics, answers })}</p>
      <div className="mt-10 flex w-full flex-col items-center gap-5 rounded-3xl border border-base-300 bg-base-200 p-6 sm:p-8">
        <div className="flex flex-col gap-1.5">
          <p className="text-[19px] font-bold">{t('interview.reviewTitle')}</p>
          <p className="text-[17px] leading-relaxed sv-muted">{t('interview.reviewLead')}</p>
        </div>
        {start.isError && <FormError>{t('facts.startError')}</FormError>}
        <div className="flex w-full flex-col items-center gap-2 sm:w-auto sm:flex-row sm:gap-5">
          <Link
            to={`/books/${id}/answers`}
            className="btn btn-primary btn-lg w-full rounded-full px-10 text-lg font-medium sm:w-auto"
          >
            {t('interview.reviewAnswers')}
          </Link>
          <button
            type="button"
            onClick={() =>
              start.mutate(undefined, { onSuccess: () => navigate(`/books/${id}/facts`) })
            }
            disabled={start.isPending}
            className="btn btn-ghost btn-lg text-base font-medium"
          >
            {start.isPending && <span className="loading loading-spinner loading-sm" />}
            {t('interview.buildNow')}
          </button>
        </div>
      </div>
    </section>
  );
}

// Emnetitlen står midt i en sætning ("Fortæl om hjemmet").
function lowerFirst(value: string) {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function formatTime(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}
