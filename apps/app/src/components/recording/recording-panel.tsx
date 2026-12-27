import { useEffect, useRef } from 'react';
import { useI18n } from '../../i18n/i18n';
import { MicIcon, SquareIcon } from '../icons';

// Ulige antal, så der er én søjle i midten. Bølgen er spejlet: stemmens dybe
// frekvenser står i midten, de lyse ude mod kanterne.
const BARS = 31;
const HALF = (BARS - 1) / 2;
// Laveste højde, så bølgen ikke forsvinder, når man tier.
const REST = 0.1;

// Feltet under en optagelse, på den cremefarvede bund: tid, en bølge der
// følger stemmen og stopknappen. Søjlerne opdateres direkte i DOM'en hver frame, ikke via React,
// så telefonen ikke skal rendere 60 gange i sekundet.
// Har optageren sat sig på pause, fordi mikrofonen blev væk (onResume), bliver
// den store knap til "Fortsæt", og stop står under den.
export function RecordingPanel({
  analyser,
  time,
  onStop,
  onResume,
}: {
  analyser: AnalyserNode | null;
  time: string;
  onStop: () => void;
  onResume?: () => void;
}) {
  const { t } = useI18n();
  const bars = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (!analyser || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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
        // Højden, ikke scaleY, så søjlens runde ender ikke klemmes flade.
        bar.style.height = `${scale * 100}%`;
      });
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [analyser]);

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <p className="sv-eyebrow flex items-center gap-2" aria-live="polite">
        {!onResume && (
          <span className="size-2.5 animate-pulse rounded-full bg-secondary" aria-hidden />
        )}
        {t(onResume ? 'interview.paused' : 'interview.recording')}
      </p>
      <p className="sv-display text-5xl tabular-nums">{time}</p>

      <div className="sv-wave-fade flex h-24 items-center gap-1" aria-hidden>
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
              className="w-1.5 rounded-full transition-[height] duration-75"
              style={{
                height: `${resting * 100}%`,
                // Bordeaux i midten, koral ude mod kanterne. Begge står tydeligt
                // på den cremefarvede bund.
                background: `color-mix(in oklab, var(--color-primary) ${Math.round(100 - distance * 100)}%, var(--color-secondary))`,
              }}
            />
          );
        })}
      </div>

      {onResume ? (
        <>
          <button
            type="button"
            onClick={onResume}
            aria-label={t('interview.resume')}
            className="btn btn-primary btn-circle size-20"
          >
            <MicIcon className="size-8" />
          </button>
          <button
            type="button"
            onClick={onStop}
            className="btn border-0 bg-base-200 hover:bg-base-300 rounded-full px-5 font-medium"
          >
            <SquareIcon className="size-4" />
            {t('interview.stop')}
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={onStop}
            aria-label={t('interview.stop')}
            className="btn btn-primary btn-circle size-20"
          >
            <SquareIcon className="size-8" />
          </button>
          <p className="text-[15px] sv-muted">{t('interview.stopHint')}</p>
        </>
      )}
    </div>
  );
}
