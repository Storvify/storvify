'use client';

import { useRef, useState } from 'react';
import { BackIcon, ForwardIcon, PauseIcon, PlayIcon } from '@/components/icons';

export interface ExamplePlayerText {
  chapter: string;
  title: string;
  narrator: string;
  play: string;
  pause: string;
  back: string;
  forward: string;
  position: string;
  missing: string;
}

const SKIP_SECONDS = 15;

function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Afspilleren på "Hør et eksempel". Uden lydfil (src null) er knapperne slået
// fra, og der står, at eksemplet mangler.
export function ExamplePlayer({ t, src }: { t: ExamplePlayerText; src: string | null }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const disabled = src === null;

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
    'flex size-12 items-center justify-center rounded-full text-primary-content transition-colors hover:bg-primary-content/10 disabled:opacity-40 disabled:hover:bg-transparent';

  return (
    <div className="flex flex-col gap-6 rounded-box bg-primary-content/5 p-6 ring-1 ring-primary-content/15 ring-inset sm:p-8">
      {src && (
        <audio
          ref={audio}
          src={src}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        />
      )}
      <div className="flex flex-col gap-1">
        <span className="sv-muted text-[15px]">{t.chapter}</span>
        <span className="font-display text-[30px] leading-tight font-bold tracking-[-0.01em]">
          {t.title}
        </span>
        <span className="sv-muted text-[15px]">{t.narrator}</span>
      </div>

      <div className="flex flex-col gap-2">
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={1}
          value={time}
          disabled={disabled}
          aria-label={t.position}
          onChange={(e) => {
            if (audio.current) audio.current.currentTime = Number(e.target.value);
          }}
          className="range range-xs w-full text-accent [--range-bg:color-mix(in_oklab,var(--color-primary-content)_20%,transparent)] [--range-thumb:var(--color-accent)] disabled:opacity-60"
        />
        <div className="sv-muted flex justify-between text-[15px]">
          {disabled ? (
            <span>{t.missing}</span>
          ) : (
            <>
              <span>{clock(time)}</span>
              <span>{clock(duration)}</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center justify-center gap-6">
        <button
          type="button"
          aria-label={t.back}
          disabled={disabled}
          onClick={() => skip(-SKIP_SECONDS)}
          className={iconButton}
        >
          <BackIcon className="size-6" />
        </button>
        <button
          type="button"
          aria-label={playing ? t.pause : t.play}
          disabled={disabled}
          onClick={toggle}
          className="flex size-20 items-center justify-center rounded-full bg-accent text-accent-content transition-transform active:scale-95 disabled:opacity-60"
        >
          {playing ? (
            <PauseIcon className="size-8" />
          ) : (
            <PlayIcon className="size-8 translate-x-0.5" />
          )}
        </button>
        <button
          type="button"
          aria-label={t.forward}
          disabled={disabled}
          onClick={() => skip(SKIP_SECONDS)}
          className={iconButton}
        >
          <ForwardIcon className="size-6" />
        </button>
      </div>
    </div>
  );
}
