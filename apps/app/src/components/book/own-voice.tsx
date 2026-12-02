import {
  queryKeys,
  useBookChapters,
  useBookVoice,
  useGiveVoiceConsent,
  useSaveVoiceSample,
} from '@storvify/api-client';
import {
  countWords,
  MIN_VOICE_SAMPLE_SECONDS,
  VOICE_CONSENT_VERSION,
  type VoiceSampleIssue,
} from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import { useRecorder } from '../../lib/use-recorder';
import { checkRecording } from '../../lib/voice-levels';
import { CheckIcon, ChevronLeftIcon, LockIcon, MicIcon } from '../icons';
import { RecordingPanel } from '../recording/recording-panel';
import { FormError } from '../ui/form-error';

// Egen stemme ved afspilleren på smagsprøven (docs/STORY_FLOW.md, "Samtykke",
// skærm 6). Brugeren har valgt "Din stemme", men der er ingen stemmeprøve
// endnu. Et låst kort viser, at stemmen låses op med samtykke; så klippes
// prøven ud af interviewet, eller brugeren læser et stykke op.
// Ja og nej har samme vægt: nej er bare at vælge Ida eller Mads, og fluebenet
// er aldrig sat på forhånd. Samtykketeksten er et udkast, som en jurist skal læse.
export function OwnVoice({ bookId, available }: { bookId: string; available: boolean }) {
  const { t } = useI18n();
  const voice = useBookVoice(bookId);
  const consent = useGiveVoiceConsent(bookId);
  const queryClient = useQueryClient();
  const [checked, setChecked] = useState(false);
  const [recording, setRecording] = useState(false);
  const hasSample = voice.data?.sample != null;

  // Når prøven findes, kan smagsprøven laves med egen stemme.
  useEffect(() => {
    if (hasSample && !available) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.sample(bookId) });
    }
  }, [hasSample, available, bookId, queryClient]);

  if (voice.isPending) return null;
  if (voice.isError) return <FormError>{t('voice.error')}</FormError>;
  const data = voice.data;

  if (data.consented && data.sample) {
    return (
      <p className="flex items-center gap-3 text-base" role="status">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-base-100">
          <CheckIcon className="size-[18px]" />
        </span>
        {t('voice.readyNote')}
      </p>
    );
  }

  if (data.extracting) {
    return (
      <div className="flex items-center gap-3" role="status">
        <span className="loading loading-spinner loading-md shrink-0" />
        <span className="flex flex-col gap-0.5">
          <span className="text-base font-bold">{t('voice.preparingTitle')}</span>
          <span className="text-sm sv-muted">{t('voice.preparingLead')}</span>
        </span>
      </div>
    );
  }

  if (recording) return <Record bookId={bookId} onBack={() => setRecording(false)} />;

  // Lyden fra interviewet blev afvist i kvalitetstjekket, så brugeren indtaler.
  // Nej er stadig at vælge Ida eller Mads.
  if (data.consented && data.issue) return <Record bookId={bookId} issue={data.issue} />;

  return (
    <div className="flex flex-col gap-4">
      {/* Et låst kort: stemmen findes først, når brugeren har sagt ja. */}
      <div className="flex items-center gap-4 rounded-2xl bg-base-100 p-4">
        <span
          aria-hidden
          className="relative flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content"
        >
          <MicIcon className="size-6" />
          <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border-2 border-base-100 bg-secondary text-secondary-content">
            <LockIcon className="size-3" />
          </span>
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-lg font-bold leading-snug">
            {t(data.consented ? 'voice.lockedConsented' : 'voice.lockedTitle')}
          </span>
          <span className="text-sm leading-snug sv-muted">
            {t(data.consented ? 'voice.lockedConsentedLead' : 'voice.lockedLead')}
          </span>
        </span>
      </div>
      <ul className="flex flex-col gap-2.5 text-base leading-snug">
        {(['voice.point.own', 'voice.point.delete', 'voice.point.withdraw'] as const).map((key) => (
          <li key={key} className="flex gap-3">
            <CheckIcon className="mt-0.5 size-[18px] shrink-0" />
            {t(key)}
          </li>
        ))}
      </ul>
      {!data.consented && (
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-base-300 bg-base-100 p-4 text-base leading-relaxed">
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
            className="checkbox checkbox-primary mt-0.5 shrink-0"
          />
          <span>{t('voice.consent')}</span>
        </label>
      )}
      {consent.isError && <FormError>{t('voice.error')}</FormError>}
      <button
        type="button"
        onClick={() =>
          // Også med samtykke: under interviewet ventes der på 2 minutters lyd,
          // så her klippes det, der er tilbage. Er der for lidt, indtales der.
          consent.mutate(
            { consentVersion: VOICE_CONSENT_VERSION },
            { onSuccess: (next) => !next.extracting && !next.sample && setRecording(true) },
          )
        }
        disabled={(!data.consented && !checked) || consent.isPending}
        className="btn btn-primary btn-lg text-lg font-medium sm:self-start sm:px-8"
      >
        {consent.isPending ? (
          <span className="loading loading-spinner loading-sm" />
        ) : (
          <MicIcon className="size-5" />
        )}
        {t(data.consented ? 'voice.prepare' : 'voice.unlock')}
      </button>
      {/* Nej er at vælge Ida eller Mads; det må ikke være sværere end ja. */}
      <p className="text-sm sv-muted">{t('voice.noThanks')}</p>
    </div>
  );
}

// Teaseren med egen stemme er testen af klonen (docs/STORY_FLOW.md, "Smagsprøve
// og stemme"). Lyder den ikke som brugeren, indtaler de en ny prøve, og
// teaseren laves om med den.
export function RedoOwnVoice({ bookId }: { bookId: string }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [recording, setRecording] = useState(false);

  if (recording) {
    return (
      <Record
        bookId={bookId}
        redo
        onBack={() => setRecording(false)}
        onSaved={() => {
          setRecording(false);
          void queryClient.invalidateQueries({ queryKey: queryKeys.books.sample(bookId) });
        }}
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setRecording(true)}
      className="link link-hover -ml-1 inline-flex min-h-11 items-center gap-2 self-start text-[15px] sv-muted"
    >
      <MicIcon className="size-4" />
      {t('voice.redo')}
    </button>
  );
}

// Op til ca. 150 ord fra bogens begyndelse: nok til et til to minutters
// oplæsning, og brugeren læser sine egne ord.
const SAMPLE_WORDS = 150;

// Der er ikke lyd nok fra interviewet, lyden blev afvist (issue), eller
// brugeren vil indtale igen (redo), så brugeren læser et stykke af bogen op.
// Panelet ligger i afspilleren, så optagelsen står ved siden af teksten.
// Optagelsen tjekkes for lydniveau og støj, før den kan gemmes.
function Record({
  bookId,
  onBack,
  onSaved,
  issue,
  redo = false,
}: {
  bookId: string;
  onBack?: () => void;
  onSaved?: () => void;
  issue?: VoiceSampleIssue;
  redo?: boolean;
}) {
  const { t } = useI18n();
  const chapters = useBookChapters(bookId);
  const recorder = useRecorder();
  const save = useSaveVoiceSample(bookId);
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

  // undefined: tjekket kører; null: optagelsen er god nok. Resultatet hører
  // til én optagelse, så en ny optagelse står som "tjekkes", til den er tjekket.
  const [checked, setChecked] = useState<{ blob: Blob; issue: VoiceSampleIssue | null } | null>(null);
  const check = recording && checked?.blob === recording.blob ? checked.issue : undefined;
  useEffect(() => {
    if (!recording) return;
    let current = true;
    void checkRecording(recording.blob).then(
      (issue) => current && setChecked({ blob: recording.blob, issue }),
    );
    return () => {
      current = false;
    };
  }, [recording]);
  const status = tooShort
    ? t('voice.tooShort', { seconds: MIN_VOICE_SAMPLE_SECONDS })
    : check === undefined
      ? t('voice.checking')
      : check
        ? t(`voice.check.${check}`)
        : t('voice.recorded');

  function submit() {
    if (!recording) return;
    save.mutate(
      {
        input: { consentVersion: VOICE_CONSENT_VERSION, durationMs: recording.durationMs },
        audio: recording.blob,
      },
      { onSuccess: () => onSaved?.() },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          disabled={recorder.state === 'recording'}
          className="link link-hover -ml-1 inline-flex min-h-11 items-center gap-1 self-start text-[15px] sv-muted"
        >
          <ChevronLeftIcon className="size-4" />
          {t('voice.back')}
        </button>
      )}
      <h3 className="text-xl font-bold leading-snug">{t('voice.recordTitle')}</h3>
      <p className="text-base leading-relaxed sv-muted">
        {t(issue ? `voice.issue.${issue}` : redo ? 'voice.redoWhy' : 'voice.recordWhy')}{' '}
        {t('voice.recordLead', { seconds: MIN_VOICE_SAMPLE_SECONDS })}
      </p>
      <div className="flex flex-col gap-4 rounded-xl bg-base-100 p-4 text-lg leading-[1.7] sm:p-5">
        {passage.map((text, i) => (
          <p key={i}>{text}</p>
        ))}
      </div>

      {(recorder.error || save.isError) && (
        <div role="alert" className="alert alert-error alert-soft text-[15px]">
          {t(
            save.isError
              ? 'voice.saveError'
              : recorder.error === 'denied'
                ? 'interview.micDenied'
                : 'interview.micFailed',
          )}
        </div>
      )}

      <div className="flex flex-col items-center gap-3">
        {recorder.state === 'idle' && (
          <>
            <p className="text-[15px] sv-muted">{t('voice.record')}</p>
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
            onStop={() => recorder.stop()}
          />
        )}

        {recorder.state === 'recorded' && audioUrl && (
          <div className="flex w-full flex-col items-center gap-3">
            <p className="text-[17px] font-bold" aria-live="polite">
              {status}
            </p>
            <audio controls src={audioUrl} className="w-full" />
            <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-center sm:gap-3">
              <button
                type="button"
                onClick={recorder.reset}
                disabled={save.isPending}
                className="btn border-0 bg-base-200 hover:bg-base-300 btn-lg text-lg font-medium"
              >
                {t('interview.redo')}
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={tooShort || check !== null || save.isPending}
                className="btn btn-primary btn-lg text-lg font-medium sm:px-8"
              >
                {save.isPending && <span className="loading loading-spinner loading-sm" />}
                {t('voice.save')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function formatTime(total: number) {
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
