'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { LandingExample, Locale } from '@storvify/shared';
import { BackIcon, ForwardIcon, PauseIcon, PlayIcon } from '@/components/icons';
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
}: {
  t: ExamplePlayerText;
  example: LandingExample[Locale];
  src: string;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Browseren kan have læst længden, før React lytter efter onLoadedMetadata.
  useEffect(() => {
    if (audio.current?.duration) setDuration(audio.current.duration);
  }, []);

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
    <div className="flex flex-col gap-6 rounded-[28px] bg-primary-content/10 p-6 sm:p-9">
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
      />
      <div className="flex flex-col gap-1">
        <span className="sv-muted text-[15px]">{example.chapter}</span>
        <span className="font-display text-[30px] leading-tight font-bold tracking-[-0.01em]">
          {example.title}
        </span>
        <span className="sv-muted text-[15px]">{example.narrator}</span>
      </div>

      <div className="flex flex-col gap-2">
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={1}
          value={time}
          aria-label={t.position}
          onChange={(e) => {
            if (audio.current) audio.current.currentTime = Number(e.target.value);
          }}
          className="sv-seek w-full"
          style={
            {
              '--progress': `${duration ? Math.min(100, (time / duration) * 100) : 0}%`,
            } as CSSProperties
          }
        />
        <div className="sv-muted flex justify-between text-[15px]">
          <span>{clock(time)}</span>
          <span>{clock(duration)}</span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-6">
        <button
          type="button"
          aria-label={t.back}
          onClick={() => skip(-SKIP_SECONDS)}
          className={iconButton}
        >
          <BackIcon className="size-6" />
        </button>
        <button
          type="button"
          aria-label={playing ? t.pause : t.play}
          onClick={toggle}
          className="flex size-20 items-center justify-center rounded-full bg-primary-content text-primary transition-transform active:scale-95"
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
          onClick={() => skip(SKIP_SECONDS)}
          className={iconButton}
        >
          <ForwardIcon className="size-6" />
        </button>
      </div>
    </div>
  );
}
