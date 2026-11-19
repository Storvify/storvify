import { useEffect, useRef } from 'react';
import { useI18n } from '../../i18n/i18n';
import { CheckIcon, MicIcon, PauseIcon, RetryIcon } from '../icons';

// Ulige antal, så der er én søjle i midten. Bølgen er spejlet: stemmens dybe
// frekvenser står i midten, de lyse ude mod kanterne.
const BARS = 34;
const HALF = (BARS - 1) / 2;
// Laveste højde, så bølgen ikke forsvinder, når man tier.
const REST = 0.12;

// Interviewets optagelse (designet I3 og I3.1 i Start/StoryFlow): et mørkt kort
// med tiden, en mint bølge, der følger stemmen, og pause. På pause skjules
// bølgen, og man vælger forfra, fortsæt eller færdig. Søjlerne opdateres
// direkte i DOM'en hver frame, ikke via React, så telefonen ikke skal rendere
// 60 gange i sekundet.
export function RecordingCard({
  analyser,
  time,
  paused,
  onPause,
  onResume,
  onRestart,
  onFinish,
  finishLabel,
}: {
  analyser: AnalyserNode | null;
  time: string;
  paused: boolean;
  onPause: () => void;
  // Uden onResume vises "Fortsæt" ikke, fx når loftet for længden er nået.
  onResume?: () => void;
  onRestart: () => void;
  onFinish: () => void;
  // Knappen, der afslutter. Uden den står der "Færdig med svaret" som i interviewet.
  finishLabel?: string;
}) {
  const { t } = useI18n();
  const bars = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (!analyser || paused || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    function draw() {
      analyser!.getByteFrequencyData(data);
      bars.current.forEach((bar, i) => {
        if (!bar) return;
        const distance = Math.abs(i - HALF);
        // Ca. 90-2800 Hz, hvor talen ligger. Lidt lavere ude mod kanterne.
        const level = (data[1 + Math.round(distance * 2)] ?? 0) / 255;
        const scale = REST + (1 - REST) * level * (1 - (distance / HALF) * 0.45);
        bar.style.transform = `scaleY(${scale})`;
      });
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [analyser, paused]);

  // Fast minimumshøjde, så kortet ikke hopper, når bølgen og pauseknappen
  // skifter til knapperne på pause og tilbage.
  return (
    <div className="flex w-full flex-col items-center gap-6 rounded-3xl bg-primary px-6 py-7 text-primary-content lg:min-h-40 lg:flex-row lg:justify-between lg:gap-10 lg:px-10">
      <div className="flex flex-col items-center gap-1.5 lg:w-40 lg:items-start" aria-live="polite">
        <p className="sv-eyebrow flex items-center gap-2 text-primary-content/80">
          {paused ? (
            <PauseIcon className="size-3.5" />
          ) : (
            <span className="size-2.5 animate-pulse rounded-full bg-accent" aria-hidden />
          )}
          {t(paused ? 'interview.paused' : 'interview.recording')}
        </p>
        <p className="sv-display text-[44px] leading-none tabular-nums lg:text-4xl">{time}</p>
      </div>

      {!paused && (
        <div className="flex h-[88px] w-full items-center justify-center lg:w-auto lg:flex-1" aria-hidden>
          {/* Fade på søjlerne selv, ikke hele feltet, så den også ses, når feltet er bredere end bølgen. */}
          <div className="sv-wave-fade flex h-full items-center gap-1">
            {Array.from({ length: BARS }, (_, i) => {
              const distance = Math.abs(i - HALF) / HALF;
              // Uden lyd (eller med reduceret bevægelse) står en rolig, spejlet bølge.
              const resting = REST + 0.35 * Math.cos((distance * Math.PI) / 2);
              return (
                <span
                  key={i}
                  ref={(el) => {
                    bars.current[i] = el;
                  }}
                  className="h-full w-1.5 rounded-full bg-gradient-to-b from-accent to-[#9FEBDD] transition-transform duration-75"
                  style={{ transform: `scaleY(${resting})` }}
                />
              );
            })}
          </div>
        </div>
      )}

      {paused ? (
        <div className="flex w-full flex-col-reverse gap-2.5 sm:w-auto sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onRestart}
            className="btn btn-ghost btn-lg rounded-full text-base font-medium text-primary-content hover:bg-primary-content/10"
          >
            <RetryIcon className="size-5" />
            {t('interview.restart')}
          </button>
          {onResume && (
            <button
              type="button"
              onClick={onResume}
              className="btn btn-accent btn-lg rounded-full text-base font-bold"
            >
              <MicIcon className="size-5" />
              {t('interview.resume')}
            </button>
          )}
          <button
            type="button"
            onClick={onFinish}
            className="btn btn-lg rounded-full border-0 bg-primary-content text-base font-bold text-primary"
          >
            <CheckIcon className="size-5" />
            {finishLabel ?? t('interview.finish')}
          </button>
        </div>
      ) : (
        // Samme bredde som tiden til venstre, så bølgen står midt i kortet.
        <div className="flex justify-end lg:w-40">
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onPause}
              aria-label={t('interview.pause')}
              className="flex size-[68px] items-center justify-center rounded-full bg-primary-content text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-content"
            >
              <PauseIcon className="size-7" />
            </button>
            <span className="text-[15px] text-primary-content/80">{t('interview.pause')}</span>
          </div>
        </div>
      )}
    </div>
  );
}
