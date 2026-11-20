import { useSaveAudioAnswer, useSaveTextAnswer } from '@storvify/api-client';
import type { TopicFollowUp } from '@storvify/shared';
import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import type { DraftKey } from '../../lib/answer-draft';
import { clock } from '../../lib/duration';
import { deleteTextDraft, loadTextDraft, saveTextDraft } from '../../lib/text-draft';
import { useRecorder, type Recording } from '../../lib/use-recorder';
import { KeyboardIcon, MessageIcon, MicIcon, ShuffleIcon, XIcon } from '../icons';
import { RecordingCard } from '../recording/recording-card';

/** Det, man fortæller mere til: et opfølgende spørgsmål, eller emnet uden spørgsmål. */
export type TellMoreAbout = { question?: TopicFollowUp };

// Så mange spørgsmål vises ad gangen i kortet.
const SHOWN = 2;

// Kortet "Tilføj mere om emnet" på emnesiden i "Dine svar". Det står øverst,
// under titlen og over teksten, som en opgave: man ser de nye spørgsmål, før
// man læser sit svar, og de har hele bredden at stå på (to ved siden af
// hinanden fra tablet). Der vises to spørgsmål ad gangen: et uddybende og et
// i en ny retning, når emnet har begge slags. "Andre spørgsmål" bladrer til
// de næste to og begynder forfra efter de sidste.
// Et tryk på en række åbner optagelsen i sidens bund (TellMoreComposer).
export function TellMoreCard({
  followUps,
  about,
  disabled,
  onAsk,
}: {
  followUps: TopicFollowUp[];
  // Det, der fortælles til lige nu, så rækken kan stå som valgt.
  about: TellMoreAbout | null;
  // Midt i en optagelse kan man ikke skifte spørgsmål.
  disabled: boolean;
  onAsk: (about: TellMoreAbout) => void;
}) {
  const { t } = useI18n();
  // Nye spørgsmål er sidens næste skridt: overskriften har samme ikon som
  // pillen "Nye spørgsmål venter på dig" i listen, så man genkender dem.
  const questions = followUps.length > 0;
  // Skiftevis uddybende og ny retning, så hvert par har lidt af hvert.
  const deeper = followUps.filter((question) => question.kind === 'deeper');
  const angles = followUps.filter((question) => question.kind === 'new_angle');
  const mixed = Array.from({ length: Math.max(deeper.length, angles.length) }).flatMap((_, i) =>
    [deeper[i], angles[i]].filter((question) => question !== undefined),
  );
  const pages = Math.ceil(mixed.length / SHOWN);
  const [page, setPage] = useState(0);
  // Listen bliver kortere, når et spørgsmål er besvaret: bliv inden for den.
  const at = pages > 0 ? page % pages : 0;
  return (
    <section className="rounded-3xl border border-base-300 bg-base-200 px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-2 text-[17px] font-bold">
          {questions && <MessageIcon className="size-5 shrink-0 text-accent" />}
          {t(questions ? 'answers.moreQuestions' : 'answers.more')}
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
        {t(followUps.length > 0 ? 'answers.morePick' : 'answers.moreHint')}
      </p>
      {followUps.length > 0 ? (
        // På mobil ligger alle spørgsmål i en række, man swiper igennem, og det
        // næste kort stikker frem. Fra tablet vises to ad gangen, og "Andre
        // spørgsmål" bladrer.
        <ul className="sv-slides -mx-6 mt-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-6 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0">
          {mixed.map((question, index) => (
            <li
              key={question.id}
              className={`w-[85%] shrink-0 snap-center md:w-auto ${Math.floor(index / SHOWN) === at ? '' : 'md:hidden'}`}
            >
              <button
                type="button"
                onClick={() => onAsk({ question })}
                disabled={disabled}
                aria-pressed={about?.question?.id === question.id}
                className="group flex h-full w-full flex-col items-start gap-3 rounded-2xl border border-base-300 bg-base-100 px-4 py-3 text-left hover:border-base-content/20 focus-visible:border-base-content/20 disabled:opacity-60 aria-pressed:border-primary"
              >
                <span className="w-full min-w-0 flex-1">
                  <span
                    className={`badge badge-soft font-bold ${question.kind === 'deeper' ? 'badge-primary' : 'badge-accent'}`}
                  >
                    {t(`interview.followUp.${question.kind}`)}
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
      ) : (
        <button
          type="button"
          onClick={() => onAsk({})}
          disabled={disabled}
          className="btn btn-accent btn-lg mt-4 rounded-full font-medium"
        >
          <MicIcon className="size-5" />
          {t('answers.tellMore')}
        </button>
      )}
    </section>
  );
}

type Mode = 'voice' | 'text';

// Bunden på emnesiden, mens man fortæller mere: spørgsmålet, mikrofonen og
// "Skriv i stedet", så man bliver på siden hos sin tekst i stedet for at blive
// sendt tilbage til interviewet. Optagelsen er den samme som i interviewet
// (RecordingCard), og svaret gemmes, når man er færdig. Lyden skrives som
// kladde på enheden undervejs (lib/answer-draft.ts); en kladde, der bliver
// liggende, hentes ind i interviewet.
export function TellMoreComposer({
  id,
  draftKey,
  title,
  about,
  onBusy,
  onClose,
}: {
  // Bogen i adressen (koden eller uuid'en), som resten af siden henter med.
  id: string;
  draftKey: DraftKey;
  // Emnets titel, vist når der ikke er et spørgsmål.
  title: string;
  about: TellMoreAbout;
  // Midt i en optagelse eller en gemning: så kan spørgsmålet ikke skiftes.
  onBusy: (busy: boolean) => void;
  // Kaldes også, når svaret er gemt.
  onClose: () => void;
}) {
  const { t } = useI18n();
  const recorder = useRecorder();
  const saveAudio = useSaveAudioAnswer(id);
  const saveText = useSaveTextAnswer(id);
  const [mode, setMode] = useState<Mode>('voice');
  // Den skrevne tekst ligger som kladde under emnet (lib/text-draft.ts), den
  // samme som i interviewet, så den står der igen, når kortet åbnes.
  const [text, setText] = useState(() => loadTextDraft(draftKey));
  const recording = recorder.state;
  const saving = saveAudio.isPending || saveText.isPending;
  const busy = recording !== 'idle' || saving;
  const followUpId = about.question?.id;

  useEffect(() => {
    onBusy(busy);
    return () => onBusy(false);
  }, [busy, onBusy]);

  function saveRecording({ blob, durationMs }: Recording) {
    saveAudio.mutate(
      { input: { topicKey: draftKey.topicKey, durationMs, followUpId }, audio: blob },
      {
        onSuccess: () => {
          recorder.reset();
          onClose();
        },
      },
    );
  }
  function switchMode(next: Mode) {
    recorder.reset();
    saveAudio.reset();
    saveText.reset();
    setMode(next);
  }

  return (
    <section
      aria-label={t('answers.more')}
      className="sv-step-in flex w-full max-w-4xl flex-col gap-4 rounded-3xl border border-base-300 bg-base-200 px-5 py-5 lg:px-7"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="sv-eyebrow">
            {about.question ? t(`interview.followUp.${about.question.kind}`) : t('answers.tellMore')}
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

      {(recorder.error || saveAudio.isError || saveText.isError) && (
        <div role="alert" className="alert alert-error alert-soft text-[15px]">
          {t(
            saveAudio.isError || saveText.isError
              ? 'interview.saveError'
              : recorder.error === 'denied'
                ? 'interview.micDenied'
                : 'interview.micFailed',
          )}
        </div>
      )}

      {mode === 'voice' && recording === 'idle' && (
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:gap-4">
          <button
            type="button"
            autoFocus
            onClick={() => void recorder.start(draftKey)}
            aria-label={t('interview.record')}
            className="btn btn-accent btn-circle size-[72px] shadow-[0_12px_30px_-12px_rgba(24,216,182,0.8)] sm:size-16"
          >
            <MicIcon className="size-8 sm:size-7" />
          </button>
          <p className="text-[19px] font-medium">{t('interview.record')}</p>
          <button
            type="button"
            onClick={() => switchMode('text')}
            className="btn btn-ghost gap-2 text-base font-medium sv-muted sm:ml-auto"
          >
            <KeyboardIcon className="size-5" />
            {t('interview.writeInstead')}
          </button>
        </div>
      )}

      {mode === 'voice' && (recording === 'recording' || recording === 'paused') && (
        <RecordingCard
          analyser={recorder.analyser}
          time={clock(recorder.seconds)}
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
      {mode === 'voice' && recording === 'recorded' && (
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
                onClick={() => switchMode('voice')}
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

      {mode === 'text' && (
        <div className="flex flex-col gap-3">
          <label className="sr-only" htmlFor="tell-more-text">
            {t('interview.answerLabel')}
          </label>
          <textarea
            id="tell-more-text"
            autoFocus
            rows={4}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              saveTextDraft(draftKey, event.target.value);
            }}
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
              onClick={() =>
                saveText.mutate(
                  { topicKey: draftKey.topicKey, text, followUpId },
                  {
                    onSuccess: () => {
                      deleteTextDraft(draftKey);
                      onClose();
                    },
                  },
                )
              }
              disabled={!text.trim() || saving}
              className="btn btn-primary btn-lg rounded-full px-10 text-lg font-medium"
            >
              {saving && <span className="loading loading-spinner loading-sm" />}
              {t(saving ? 'interview.saving' : 'answers.saveMore')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
