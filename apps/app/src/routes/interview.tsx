import { useBook, useBookStory, useSaveAudioAnswer, useSaveTextAnswer } from '@storvify/api-client';
import type { BookStory } from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';
import { CheckIcon, HelpIcon, MicIcon, XIcon } from '../components/icons';
import { guideSeen, InterviewGuide } from '../components/interview-guide';
import { RecordingPanel } from '../components/recording-panel';
import { useI18n } from '../i18n/i18n';
import { useRecorder } from '../lib/use-recorder';

// Interviewet i fuld skærm uden header, ligesom opsætningen (docs/STORY_FLOW.md).
// Ét emne ad gangen: spørgsmålet stort, optageknappen fast nederst og "Skriv i
// stedet" som andet valg. Under spørgsmålet står emnets ledende spørgsmål som
// en tjekliste, man selv sætter flueben i, så man ikke går i stå. Første gang åbner mini-guiden oven på skærmen,
// og hjælpeknappen øverst åbner den igen. "Gem svar" sender lyden eller teksten
// til api'en og går videre til næste emne. Spørgsmålet er stadig bygget af
// emnets titel; transskription og AI-spørgsmål kommer i de næste faser.
export function Interview() {
  const { id = '' } = useParams();
  const { locale } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const story = useBookStory(id, locale);

  if (isPending || story.isPending) return null;
  if (error || story.error) return <Navigate to="/" replace />;
  // Fortæl frit har ingen emner; den bog hører til sine minder.
  if (book.setupStep || book.flow.includes('memories')) {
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
  function next() {
    reset();
    setChecked([]);
    setIndex((i) => i + 1);
  }
  function save() {
    if (!topic) return;
    if (mode === 'text') {
      saveText.mutate({ topicKey: topic.key, text }, { onSuccess: next });
    } else if (recorder.recording) {
      const { blob, durationMs } = recorder.recording;
      saveAudio.mutate(
        { input: { topicKey: topic.key, durationMs }, audio: blob },
        { onSuccess: next },
      );
    }
  }
  function switchMode(next: Mode) {
    reset();
    setMode(next);
  }

  return (
    <div className="min-h-dvh">
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 sm:px-8">
        {/* Headeren står fast øverst, så "Gem og luk" altid kan nås. */}
        <div className="sticky top-0 z-20 -mx-4 flex items-center bg-base-100 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 sm:-mx-8 sm:px-8 gap-3">
          <Link
            to={`/books/${id}/story`}
            className="btn btn-ghost -ml-3 gap-1.5 px-3 text-[15px] font-medium"
          >
            <XIcon className="size-5" />
            {t('interview.close')}
          </Link>
          <div className="flex flex-1 gap-1.5" aria-hidden>
            {topics.map((item, i) => (
              <span
                key={item.key}
                className={
                  i < index || item.status === 'done'
                    ? 'h-1 flex-1 rounded-full bg-primary transition-colors duration-300'
                    : i === index
                      ? 'h-1 flex-1 rounded-full bg-primary/40 transition-colors duration-300'
                      : 'h-1 flex-1 rounded-full bg-base-300 transition-colors duration-300'
                }
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setParams({ guide: '1' }, { replace: true })}
            aria-label={t('interview.howItWorks')}
            title={t('interview.howItWorks')}
            className="btn btn-ghost btn-circle -mr-2 sv-muted"
          >
            <HelpIcon className="size-6" />
          </button>
        </div>

        {topic ? (
          <section key={topic.key} className="sv-step-in mt-10 flex flex-1 flex-col lg:mt-16">
            <p className="text-[15px] sv-muted">
              {t('interview.topic', { current: index + 1, total: topics.length })} · {topic.title}
            </p>
            <h1 className="sv-display mt-2 text-[32px] leading-tight lg:text-5xl">
              {t('interview.question', { topic: lowerFirst(topic.title) })}
            </h1>
            <p className="mt-3 text-[17px] leading-relaxed sv-muted">{t('interview.lead')}</p>

            {topic.prompts.length > 0 && (
              <div className="mt-6 rounded-box bg-base-200 p-5">
                <p className="text-[15px] font-medium">{t('interview.promptsTitle')}</p>
                <ul className="mt-3 flex flex-col gap-3">
                  {topic.prompts.map((prompt, i) => (
                    <li key={prompt}>
                      <label className="flex cursor-pointer items-start gap-3 text-[17px] leading-snug">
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
                          className="checkbox checkbox-primary checkbox-sm mt-0.5"
                        />
                        <span className={checked.includes(i) ? 'sv-muted line-through' : undefined}>
                          {prompt}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {mode === 'text' && (
              <fieldset className="fieldset mt-8">
                <label className="label text-[15px]" htmlFor="answer">
                  {t('interview.answerLabel')}
                </label>
                <textarea
                  id="answer"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder={t('interview.answerPlaceholder')}
                  className="textarea h-48 w-full text-[17px] leading-relaxed"
                />
              </fieldset>
            )}
          </section>
        ) : (
          <section className="sv-step-in mt-16 flex flex-1 flex-col items-center text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-primary text-primary-content">
              <CheckIcon className="size-8" />
            </span>
            <h1 className="sv-display mt-6 text-[32px] leading-tight">{t('interview.done')}</h1>
            <p className="mt-3 text-[17px] leading-relaxed sv-muted">{t('interview.doneLead')}</p>
          </section>
        )}

        {/* Handlingerne står fast nederst, så de kan nås, uanset hvor langt svaret er.
            Under optagelsen viser feltet bølgen på samme cremefarvede bund. */}
        <div className="sticky bottom-0 -mx-4 mt-8 flex flex-col items-center gap-3 border-t border-base-300 bg-base-100 px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8">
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

          {!topic && (
            <Link
              to={`/books/${id}/story`}
              className="btn btn-primary btn-lg w-full text-lg font-medium"
            >
              {t('interview.toStory')}
            </Link>
          )}

          {topic && mode === 'voice' && recording === 'recording' && (
            <RecordingPanel
              analyser={recorder.analyser}
              time={formatTime(seconds)}
              onStop={recorder.stop}
            />
          )}

          {topic && mode === 'voice' && recording === 'idle' && (
            <>
              <p className="flex h-6 items-center text-[15px] sv-muted">{t('interview.record')}</p>
              <button
                type="button"
                onClick={() => void recorder.start()}
                aria-label={t('interview.record')}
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

          {topic && mode === 'voice' && recording === 'recorded' && (
            <>
              <p className="text-[15px]" aria-live="polite">
                {t('interview.recorded')}{' '}
                <span className="tabular-nums sv-muted">{formatTime(seconds)}</span>
              </p>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="btn btn-primary btn-lg w-full text-lg font-medium"
              >
                {saving && <span className="loading loading-spinner loading-sm" />}
                {t(saving ? 'interview.saving' : 'interview.save')}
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

          {topic && mode === 'text' && (
            <>
              <button
                type="button"
                onClick={save}
                disabled={!text.trim() || saving}
                className="btn btn-primary btn-lg w-full text-lg font-medium"
              >
                {saving && <span className="loading loading-spinner loading-sm" />}
                {t(saving ? 'interview.saving' : 'interview.save')}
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
      <InterviewGuide />
    </div>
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
