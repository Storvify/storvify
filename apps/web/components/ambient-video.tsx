'use client';

import { useEffect, useRef, useState } from 'react';
import { PauseIcon, PlayIcon } from '@/components/icons';

// Stemningsvideoen på forsiden. Den kører i løkke uden lyd, så den skal kunne
// stoppes (WCAG 2.2.2). Har brugeren slået animationer fra, starter den ikke
// af sig selv; plakaten står, til brugeren trykker afspil.
export function AmbientVideo({
  src,
  poster,
  className,
  playLabel,
  pauseLabel,
}: {
  src: string;
  poster: string;
  className: string;
  playLabel: string;
  pauseLabel: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Afvist autoplay (fx sparetilstand) giver bare plakaten og afspilknappen.
    ref.current?.play().catch(() => {});
  }, []);

  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  };

  return (
    <>
      <video
        ref={ref}
        aria-hidden="true"
        className={className}
        src={src}
        poster={poster}
        muted
        loop
        playsInline
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? pauseLabel : playLabel}
        className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full bg-primary/70 text-primary-content transition-colors hover:bg-primary sm:top-4 sm:right-4"
      >
        {playing ? <PauseIcon className="size-5" /> : <PlayIcon className="size-5" />}
      </button>
    </>
  );
}
