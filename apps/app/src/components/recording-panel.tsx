import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n/i18n';
import { SquareIcon } from './icons';

// Ulige antal, så der er én søjle i midten. Bølgen er spejlet: stemmens dybe
// frekvenser står i midten, de lyse ude mod kanterne.
const BARS = 31;
const HALF = (BARS - 1) / 2;
// Laveste højde, så bølgen ikke forsvinder, når man tier.
const REST = 0.1;

// Den bordeaux boks under en optagelse: tid, en bølge der følger stemmen og
// stopknappen. Søjlerne opdateres direkte i DOM'en hver frame, ikke via React,
// så telefonen ikke skal rendere 60 gange i sekundet.
export function RecordingPanel({
  analyser,
  time,
  onStop,
}: {
  analyser: AnalyserNode | null;
  time: string;
  onStop: () => void;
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
        bar.style.transform = `scaleY(${scale})`;
      });
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [analyser]);

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <p className="sv-eyebrow flex items-center gap-2 text-primary-content" aria-live="polite">
        <span className="size-2.5 animate-pulse rounded-full bg-accent" aria-hidden />
        {t('interview.recording')}
      </p>
      <p className="sv-display text-5xl tabular-nums">{time}</p>

      <div className="flex h-24 items-center gap-1" aria-hidden>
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
              className="h-full w-1.5 rounded-full transition-transform duration-75"
              style={{
                transform: `scaleY(${resting})`,
                // Mint i midten, dæmpet creme ude mod kanterne.
                background: `color-mix(in oklab, var(--color-accent) ${Math.round(100 - distance * 75)}%, color-mix(in oklab, var(--color-primary-content) 55%, transparent))`,
              }}
            />
          );
        })}
      </div>

      <button
        type="button"
        onClick={onStop}
        aria-label={t('interview.stop')}
        className="btn btn-circle size-20 border-0 bg-primary-content text-primary hover:bg-base-200"
      >
        <SquareIcon className="size-8" />
      </button>
      <p className="text-[15px] opacity-80">{t('interview.stopHint')}</p>
    </div>
  );
}
