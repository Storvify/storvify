import {
  useBook,
  useBookChapters,
  useBookVoice,
  useChooseTextOnly,
  useSaveVoiceSample,
} from '@storvify/api-client';
import {
  countWords,
  MIN_VOICE_SAMPLE_SECONDS,
  VOICE_CONSENT_VERSION,
  type Book,
} from '@storvify/shared';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { FormError } from '../components/auth-shell';
import { FLOW_BUTTON, FlowFooter, FlowPage } from '../components/flow';
import { CheckIcon, ChevronLeftIcon, MicIcon } from '../components/icons';
import { RecordingPanel } from '../components/recording-panel';
import { useI18n } from '../i18n/i18n';
import { useRecorder } from '../lib/use-recorder';

// Oplæsningen (docs/STORY_FLOW.md, "Din stemme"), bygget på designet "Skal
// bogen læses op med din stemme?" (D5). Teksten er låst, og brugeren vælger:
// læs et stykke af bogen op, så vi kan lære stemmen (samtykke 2), eller kun
// tekst. Ja og nej har samme vægt, og fluebenet er aldrig sat på forhånd
// (docs/DOMAIN.md, "Samtykke"). Samtykketeksten er et udkast, som en jurist
// skal læse. Kloningen og lyden er ikke bygget endnu.
export function Voice() {
  const { id = '' } = useParams();
  const { data: book, isPending, error } = useBook(id);
  const voice = useBookVoice(id);

  if (isPending || voice.isPending) return null;
  if (error || voice.error) return <Navigate to="/" replace />;
  if (book.progress.stage !== 'voice') return <Navigate to={`/books/${id}`} replace />;

  return (
    <FlowPage book={book}>
      {book.progress.actor === 'storvify' ? <Saved id={id} /> : <Choose book={book} />}
    </FlowPage>
  );
}

function Choose({ book }: { book: Book }) {
  const [step, setStep] = useState<'offer' | 'record'>('offer');
  return step === 'offer' ? (
    <Offer book={book} onAccept={() => setStep('record')} />
  ) : (
    <Record book={book} onBack={() => setStep('offer')} />
  );
}

// Søjlernes højder i bølgen, som i designet.
const WAVE = [
  18, 30, 46, 62, 40, 78, 96, 70, 52, 88, 110, 84, 60, 44, 72, 100, 116, 92, 66, 48, 80, 104, 74,
  56, 38, 64, 86, 58, 40, 28, 50, 34, 22, 14,
];

function Offer({ book, onAccept }: { book: Book; onAccept: () => void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [consent, setConsent] = useState(false);
  const textOnly = useChooseTextOnly(book.id);

  return (
    <>
      <section className="sv-step-in mt-2 flex flex-1 flex-col">
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">{t('voice.title')}</h1>
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed sv-muted lg:text-xl">
          {t('voice.lead')}
        </p>

        <div className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-12">
          <div className="flex flex-col gap-6 rounded-3xl bg-primary p-6 text-primary-content sm:p-10">
            <div
              aria-hidden
              className="flex h-16 items-center justify-center gap-[3px] sm:h-24 sm:gap-1"
            >
              {WAVE.map((height, i) => (
                <span
                  key={i}
                  className="sv-breath w-1 rounded-full bg-gradient-to-b from-accent to-accent/50 sm:w-[5px]"
                  style={{
                    height: `${Math.round(height * 0.8)}%`,
                    animationDelay: `${((i * 0.11) % 1.8).toFixed(2)}s`,
                    opacity: 0.55 + (height / 116) * 0.45,
                  }}
                />
              ))}
            </div>
            <p className="text-[17px] leading-relaxed text-primary-content/80 sm:text-[19px]">
              {t('voice.card')}
            </p>
          </div>

          <div className="flex flex-col">
            <ul className="flex flex-col gap-3.5 text-[17px] leading-snug lg:text-lg">
              {(['voice.point.own', 'voice.point.delete', 'voice.point.withdraw'] as const).map(
                (key) => (
                  <li key={key} className="flex gap-3">
                    <CheckIcon className="mt-0.5 size-5 shrink-0" />
                    {t(key)}
                  </li>
                ),
              )}
            </ul>
            <label className="mt-7 flex cursor-pointer items-start gap-3 rounded-xl border border-base-300 bg-base-200 p-4 text-base leading-relaxed">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="checkbox checkbox-primary mt-0.5 shrink-0"
              />
              <span>{t('voice.consent')}</span>
            </label>
          </div>
        </div>
      </section>

      <FlowFooter
        note={t('voice.footerNote')}
        error={textOnly.isError && <FormError>{t('voice.error')}</FormError>}
      >
        {/* Ja og nej har samme størrelse; nej er ikke gemt væk. */}
        <div className="flex flex-col-reverse gap-2 lg:flex-row lg:gap-3">
          <button
            type="button"
            onClick={() =>
              textOnly.mutate(undefined, { onSuccess: () => navigate(`/books/${book.id}`) })
            }
            disabled={textOnly.isPending}
            className="btn btn-lg w-full border-base-300 bg-base-100 text-lg font-medium lg:w-auto lg:px-8"
          >
            {t('voice.textOnly')}
          </button>
          <button type="button" onClick={onAccept} disabled={!consent} className={FLOW_BUTTON}>
            <MicIcon className="size-5" />
            {t('voice.start')}
          </button>
        </div>
      </FlowFooter>
    </>
  );
}

// Op til ca. 150 ord fra bogens begyndelse: nok til et til to minutters
// oplæsning, og brugeren læser sine egne ord.
const SAMPLE_WORDS = 150;

function Record({ book, onBack }: { book: Book; onBack: () => void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const chapters = useBookChapters(book.id);
  const recorder = useRecorder();
  const save = useSaveVoiceSample(book.id);
  const { recording } = recorder;

  const passage = useMemo(() => {
    const paragraphs: string[] = [];
    let words = 0;
    for (const chapter of chapters.data?.chapters ?? []) {
      for (const paragraph of chapter.paragraphs) {
        if (words >= SAMPLE_WORDS) break;
        paragraphs.push(paragraph.text);
        words += countWords(paragraph.text);
      }
    }
    return paragraphs;
  }, [chapters.data]);

  const audioUrl = useMemo(
    () => (recording ? URL.createObjectURL(recording.blob) : null),
    [recording],
  );
  useEffect(
    () => () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    },
    [audioUrl],
  );

  const tooShort = recording !== null && recording.durationMs < MIN_VOICE_SAMPLE_SECONDS * 1000;

  function submit() {
    if (!recording) return;
    save.mutate(
      {
        input: { consentVersion: VOICE_CONSENT_VERSION, durationMs: recording.durationMs },
        audio: recording.blob,
      },
      { onSuccess: () => navigate(`/books/${book.id}`) },
    );
  }

  return (
    <>
      <section className="sv-step-in mt-2 flex flex-1 flex-col">
        <button
          type="button"
          onClick={onBack}
          disabled={recorder.state === 'recording'}
          className="link link-hover -ml-1 inline-flex min-h-11 items-center gap-1 self-start text-[15px] sv-muted"
        >
          <ChevronLeftIcon className="size-4" />
          {t('voice.back')}
        </button>
        <h1 className="sv-display mt-1 text-[32px] leading-tight lg:text-5xl">
          {t('voice.recordTitle')}
        </h1>
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed sv-muted lg:text-xl">
          {t('voice.recordLead', { seconds: MIN_VOICE_SAMPLE_SECONDS })}
        </p>
        <div className="mt-8 flex max-w-3xl flex-col gap-5 rounded-3xl border border-base-300 bg-base-200 p-6 text-[20px] leading-[1.7] sm:p-8 lg:text-[22px]">
          {passage.map((text, i) => (
            <p key={i}>{text}</p>
          ))}
        </div>
      </section>

      {/* Bunden står fast, så optageknappen kan nås, mens man læser. */}
      <div className="sticky bottom-0 -mx-4 mt-10 flex flex-col items-center gap-3 border-t border-base-300 bg-base-100 px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12">
        {(recorder.error || save.isError) && (
          <div role="alert" className="alert alert-error alert-soft w-full text-[15px]">
            {t(
              save.isError
                ? 'voice.saveError'
                : recorder.error === 'denied'
                  ? 'interview.micDenied'
                  : 'interview.micFailed',
            )}
          </div>
        )}

        {recorder.state === 'idle' && (
          <>
            <p className="flex h-6 items-center text-[15px] sv-muted">{t('voice.record')}</p>
            <button
              type="button"
              onClick={() => void recorder.start()}
              aria-label={t('voice.record')}
              className="btn btn-primary btn-circle size-20"
            >
              <MicIcon className="size-8" />
            </button>
          </>
        )}

        {recorder.state === 'recording' && (
          <RecordingPanel
            analyser={recorder.analyser}
            time={formatTime(recorder.seconds)}
            onStop={recorder.stop}
          />
        )}

        {recorder.state === 'recorded' && audioUrl && (
          <div className="flex w-full max-w-xl flex-col items-center gap-3">
            <p className="text-[17px] font-bold" aria-live="polite">
              {t(tooShort ? 'voice.tooShort' : 'voice.recorded', {
                seconds: MIN_VOICE_SAMPLE_SECONDS,
              })}
            </p>
            <audio controls src={audioUrl} className="w-full" />
            <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-center sm:gap-3">
              <button
                type="button"
                onClick={recorder.reset}
                disabled={save.isPending}
                className="btn btn-lg border-base-300 bg-base-100 text-lg font-medium"
              >
                {t('interview.redo')}
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={tooShort || save.isPending}
                className="btn btn-primary btn-lg text-lg font-medium sm:px-8"
              >
                {save.isPending && <span className="loading loading-spinner loading-sm" />}
                {t('voice.save')}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// Stemmen er gemt; nu er det vores tur. Lydjobbet er ikke bygget endnu.
function Saved({ id }: { id: string }) {
  const { t } = useI18n();
  return (
    <section className="sv-step-in mt-2 flex max-w-xl flex-col gap-3">
      <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-content">
        <CheckIcon className="size-7" />
      </span>
      <h1 className="sv-display mt-3 text-[32px] leading-tight lg:text-5xl">
        {t('voice.savedTitle')}
      </h1>
      <p className="text-[17px] leading-relaxed sv-muted lg:text-xl">{t('voice.waiting')}</p>
      <Link
        to={`/books/${id}`}
        className="btn btn-primary btn-lg mt-4 w-full text-lg font-medium sm:w-auto sm:px-8"
      >
        {t('book.toOverview')}
      </Link>
    </section>
  );
}

function formatTime(total: number) {
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
