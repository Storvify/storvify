import { useSaveAudioAnswer } from '@storvify/api-client';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import type { DraftKey } from '../../lib/answer-draft';
import { useAnswerParts } from '../../lib/answer-parts';
import { ASK_BADGE, askLabel, type Ask } from '../../lib/question';
import { useRecorder, type Recording } from '../../lib/use-recorder';
import { MessageIcon, MicIcon, ShuffleIcon, XIcon } from '../icons';
import { RecordingCard } from '../recording/recording-card';

/**
 * Det, man fortæller mere til: et af emnets hovedspørgsmål, et opfølgende
 * spørgsmål, eller emnet uden spørgsmål (det første hovedspørgsmål).
 */
export type TellMoreAbout = { question?: Ask };

// Så mange spørgsmål vises ad gangen i kortet.
const SHOWN = 2;

// Kortet "Nye spørgsmål til dig" på emnesiden i "Dine svar". Det står øverst,
// under titlen og over teksten, som en opgave: man ser de nye spørgsmål, før
// man læser sit svar, og de har hele bredden at stå på (to ved siden af
// hinanden fra tablet). Emnets hovedspørgsmål uden svar står først. Derefter
// vises de opfølgende to ad gangen: et uddybende og et i en ny retning, når
// emnet har begge slags. "Andre spørgsmål" bladrer til
// de næste to og begynder forfra efter de sidste.
// Et tryk på en række åbner interviewet på netop det spørgsmål. Kortet står
// kun, når der er spørgsmål: at fortælle mere til et besvaret spørgsmål sker
// med knapperne under det i teksten.
export function TellMoreCard({
  followUps,
  about,
  disabled,
  onAsk,
}: {
  followUps: Ask[];
  // Det, der fortælles til lige nu, så rækken kan stå som valgt.
  about: TellMoreAbout | null;
  // Midt i en optagelse kan man ikke skifte spørgsmål.
  disabled: boolean;
  onAsk: (question: Ask) => void;
}) {
  const { t } = useI18n();
  // Skiftevis uddybende og ny retning, så hvert par har lidt af hvert.
  const deeper = followUps.filter((question) => question.kind === 'deeper');
  const angles = followUps.filter((question) => question.kind === 'new_angle');
  const mixed = [
    ...followUps.filter((question) => question.kind === 'main'),
    ...Array.from({ length: Math.max(deeper.length, angles.length) }).flatMap((_, i) =>
      [deeper[i], angles[i]].filter((question) => question !== undefined),
    ),
  ];
  const pages = Math.ceil(mixed.length / SHOWN);
  const [page, setPage] = useState(0);
  // Listen bliver kortere, når et spørgsmål er besvaret: bliv inden for den.
  const at = pages > 0 ? page % pages : 0;
  return (
    <section className="rounded-3xl border border-base-300 bg-base-200 px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-2 text-[17px] font-bold">
          {/* Samme ikon som pillen "Nye spørgsmål venter på dig" i listen, så man genkender dem. */}
          <MessageIcon className="size-5 shrink-0 text-accent" />
          {t('answers.moreQuestions')}
        </h2>
        {pages > 1 && (
          <button
            type="button"
            onClick={() => setPage(at + 1)}
            disabled={disabled}
            className="btn btn-ghost btn-sm -mr-2 hidden gap-2 rounded-full text-[15px] font-medium md:inline-flex"
          >
            <ShuffleIcon className="size-4" />
            {t('answers.otherQuestions')}
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[15px] leading-normal sv-muted">
        {t('answers.morePick')}
      </p>
      {/* På mobil ligger alle spørgsmål i en række, man swiper igennem, og det
          næste kort stikker frem. Fra tablet vises to ad gangen, og "Andre
          spørgsmål" bladrer. */}
      <ul className="sv-slides -mx-6 mt-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-6 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0">
        {mixed.map((question, index) => (
          <li
            key={question.id}
            className={`w-[85%] shrink-0 snap-center md:w-auto ${Math.floor(index / SHOWN) === at ? '' : 'md:hidden'}`}
          >
            <button
              type="button"
              onClick={() => onAsk(question)}
              disabled={disabled}
              aria-pressed={about?.question?.id === question.id}
              className="group flex h-full w-full flex-col items-start gap-3 rounded-2xl border border-base-300 bg-base-100 px-4 py-3 text-left hover:border-base-content/20 focus-visible:border-base-content/20 disabled:opacity-60 aria-pressed:border-selected"
            >
              <span className="w-full min-w-0 flex-1">
                <span className={`badge badge-soft font-bold ${ASK_BADGE[question.kind]}`}>
                  {askLabel(question, t)}
                </span>
                <span className="mt-2 block text-base font-bold leading-snug">{question.text}</span>
                <span className="sr-only">{t('answers.tellAbout')}</span>
              </span>
              {/* Synlig knap under spørgsmålet, så kortet læses som en knap og ikke som en note. */}
              <span
                aria-hidden
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-sm font-medium text-accent-content"
              >
                <MicIcon className="size-4" />
                {t('answers.answerQuestion')}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Bunden på emnesiden, mens man fortæller mere: spørgsmålet og mikrofonen, så
// man bliver på siden hos sin tekst i stedet for at blive sendt tilbage til
// interviewet. Tekst tilføjes nederst i tråden på siden, ikke her. Optagelsen er den samme som i interviewet
// (RecordingCard), og svaret gemmes, når man er færdig. Lyden skrives som
// kladde på enheden undervejs (lib/answer-draft.ts); en kladde, der bliver
// liggende, hentes ind i interviewet.
export function TellMoreComposer({
  id,
  draftKey,
  title,
  about,
  autoStart = false,
  onBusy,
  onClose,
}: {
  // Bogen i adressen (koden eller uuid'en), som resten af siden henter med.
  id: string;
  draftKey: DraftKey;
  // Emnets titel, vist når der ikke er et spørgsmål.
  title: string;
  about: TellMoreAbout;
  // Optagelsen starter med det samme, når kortet åbnes (mikrofonen i trådens
  // felt), i stedet for at vente på et tryk mere.
  autoStart?: boolean;
  // Midt i en optagelse eller en gemning: så kan spørgsmålet ikke skiftes.
  onBusy: (busy: boolean) => void;
  // Kaldes også, når svaret er gemt.
  onClose: () => void;
}) {
  const { t } = useI18n();
  const recorder = useRecorder();
  const saveAudio = useSaveAudioAnswer(id);
  // Delene af en lang optagelse gemmes, mens man taler videre.
  const parts = useAnswerParts(id, draftKey.userId, draftKey.bookId);
  const recording = recorder.state;
  const saving = saveAudio.isPending;
  const busy = recording !== 'idle' || saving;
  const followUpId = about.question?.kind === 'main' ? undefined : about.question?.id;
  const questionIndex = about.question?.kind === 'main' ? about.question.main : undefined;
  const reserveQuestionId = about.question?.kind === 'main' ? about.question.reserveId : undefined;
  const input = { topicKey: draftKey.topicKey, followUpId, questionIndex, reserveQuestionId };
  function start() {
    return recorder.start(draftKey, { onPart: (part) => void parts.add(draftKey, part, input) });
  }

  // Kun én gang, også når React kører effekten to gange i udvikling.
  // Mens mikrofonen gøres klar, vises knappen "Tryk og fortæl" ikke, så den
  // ikke blinker, før optagelsen står der. Fejler det, kommer knappen frem.
  const started = useRef(false);
  const [starting, setStarting] = useState(autoStart);
  useEffect(() => {
    if (!autoStart || started.current) return;
    started.current = true;
    void start().finally(() => setStarting(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- kun når kortet åbnes
  }, []);

  useEffect(() => {
    onBusy(busy);
    return () => onBusy(false);
  }, [busy, onBusy]);

  function saveRecording({ blob, durationMs }: Recording) {
    saveAudio.mutate(
      {
        input: { ...input, durationMs },
        audio: blob,
      },
      {
        onSuccess: () => {
          recorder.reset();
          onClose();
        },
      },
    );
  }
  function redo() {
    recorder.reset();
    saveAudio.reset();
  }

  return (
    <section
      aria-label={t('answers.more')}
      className="sv-step-in flex w-full max-w-4xl flex-col gap-4 rounded-3xl border border-base-300 bg-base-200 px-5 py-5 lg:px-7"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="sv-eyebrow">
            {about.question ? askLabel(about.question, t) : t('answers.tellMore')}
          </p>
          <p className="mt-1 text-[19px] font-bold leading-snug">{about.question?.text ?? title}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label={t('answers.moreClose')}
          title={t('answers.moreClose')}
          className="btn btn-ghost btn-circle -mr-2 -mt-1 sv-muted"
        >
          <XIcon className="size-5" />
        </button>
      </div>

      {(recorder.error || saveAudio.isError) && (
        <div role="alert" className="alert alert-error alert-soft text-[15px]">
          {t(
            saveAudio.isError
              ? 'interview.saveError'
              : recorder.error === 'denied'
                ? 'interview.micDenied'
                : 'interview.micFailed',
          )}
        </div>
      )}

      {parts.failed && (
        <div role="alert" className="alert alert-error alert-soft text-[15px]">
          <span>{t('interview.draftPartError')}</span>
          <button type="button" onClick={parts.retry} className="btn btn-sm">
            {t('interview.retry')}
          </button>
        </div>
      )}

      {recording === 'idle' && !starting && (
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:gap-4">
          <button
            type="button"
            autoFocus
            onClick={() => void start()}
            aria-label={t('interview.record')}
            className="btn btn-accent btn-circle size-[72px] shadow-[0_12px_30px_-12px_rgba(24,216,182,0.8)] sm:size-16"
          >
            <MicIcon className="size-8 sm:size-7" />
          </button>
          <p className="text-[19px] font-medium">{t('interview.record')}</p>
        </div>
      )}

      {(recording === 'recording' || recording === 'paused') && (
        <RecordingCard
          analyser={recorder.analyser}
          seconds={recorder.seconds}
          paused={recording === 'paused'}
          onPause={recorder.pause}
          onResume={recorder.resume}
          onRestart={recorder.discard}
          // Her gemmes svaret med det samme, så knappen hedder "Gem svaret":
          // den stopper optagelsen og gemmer lyden, når den er klar.
          onFinish={() => recorder.stop(saveRecording)}
          finishLabel={t('answers.saveMore')}
        />
      )}

      {/* Lyden gemmes af sig selv efter "Gem svaret". Fejler det, eller
          stoppede optagelsen ved loftet, kan man gemme eller optage forfra. */}
      {recording === 'recorded' && (
        <div className="flex flex-col items-center gap-3" aria-live="polite">
          {saving ? (
            <p className="flex items-center gap-2 py-2 text-[17px]">
              <span className="loading loading-spinner loading-sm" />
              {t('interview.saving')}
            </p>
          ) : (
            <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
              <button
                type="button"
                onClick={redo}
                className="btn btn-ghost btn-lg text-base font-medium"
              >
                {t('interview.redo')}
              </button>
              <button
                type="button"
                onClick={() => recorder.recording && saveRecording(recorder.recording)}
                className="btn btn-primary btn-lg rounded-full px-10 text-lg font-medium"
              >
                {t('answers.saveMore')}
              </button>
            </div>
          )}
        </div>
      )}

    </section>
  );
}
