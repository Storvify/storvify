'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { LandingExample, Locale } from '@storvify/shared';
import { Back15Icon, Forward15Icon, PauseIcon, PlayIcon } from '@/components/icons';
import { SKIP_SECONDS, type content } from '@/lib/content';

type ExamplePlayerText = (typeof content)[Locale]['example']['player'];

function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Afspilleren til lydeksemplet på forsiden og "Sådan virker det".
export function ExamplePlayer({
  t,
  example,
  src,
  onTime,
}: {
  t: ExamplePlayerText;
  example: LandingExample[Locale];
  src: string;
  onTime?: (seconds: number) => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => onTime?.(time), [time, onTime]);

  // Browseren kan have læst længden, før React lytter efter onLoadedMetadata.
  useEffect(() => {
    if (audio.current?.duration) setDuration(audio.current.duration);
  }, []);

  // onTimeUpdate kommer kun ca. 4 gange i sekundet. Mens der spilles, læses
  // tiden hver frame, så tidslinjen glider.
  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function tick() {
      if (audio.current) setTime(audio.current.currentTime);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) void el.play();
    else el.pause();
  };
  const skip = (delta: number) => {
    const el = audio.current;
    if (el) el.currentTime = Math.min(Math.max(0, el.currentTime + delta), el.duration || 0);
  };

  const iconButton =
    'flex size-12 items-center justify-center rounded-full text-primary-content transition-colors hover:bg-primary-content/10';

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 rounded-[28px] bg-primary-content/10 p-5 sm:p-6">
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
      />
      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-label={playing ? t.pause : t.play}
          onClick={toggle}
          className="flex size-14 flex-none items-center justify-center rounded-full bg-primary-content text-primary transition-transform active:scale-95"
        >
          {playing ? (
            <PauseIcon className="size-6" />
          ) : (
            <PlayIcon className="size-6 translate-x-0.5" />
          )}
        </button>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="sv-muted text-[15px]">{example.chapter}</span>
          <span className="font-display text-[22px] leading-tight font-bold tracking-[-0.01em] sm:text-[24px]">
            {example.title}
          </span>
          <span className="sv-muted text-[15px]">{example.narrator}</span>
        </div>
      </div>

      <div className="flex flex-col">
        <input
          type="range"
          min={0}
          max={duration || 1}
          step="any"
          value={time}
          aria-label={t.position}
          aria-valuetext={clock(time)}
          onChange={(e) => {
            const next = Number(e.target.value);
            setTime(next);
            if (audio.current) audio.current.currentTime = next;
          }}
          className="sv-seek w-full"
          style={{ '--progress': duration ? Math.min(1, time / duration) : 0 } as CSSProperties}
        />
        <div className="flex items-center justify-between text-[15px] tabular-nums">
          <span className="sv-muted w-12">{clock(time)}</span>
          <div className="flex gap-4">
            <button
              type="button"
              aria-label={t.back}
              onClick={() => skip(-SKIP_SECONDS)}
              className={iconButton}
            >
              <Back15Icon className="size-7" />
            </button>
            <button
              type="button"
              aria-label={t.forward}
              onClick={() => skip(SKIP_SECONDS)}
              className={iconButton}
            >
              <Forward15Icon className="size-7" />
            </button>
          </div>
          <span className="sv-muted w-12 text-right">{clock(duration)}</span>
        </div>
      </div>
    </div>
  );
}
