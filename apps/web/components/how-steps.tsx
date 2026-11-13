import type { CSSProperties, ReactNode } from 'react';
import { MicIcon, PlayIcon } from '@/components/icons';

// "Sådan virker det" som tre små scener i stedet for tre ens kort: et
// spørgsmål og et svar med stemmen, svaret som et kapitel, og bogen der bliver
// lyttet til. Scenerne er pynt; overskrift og tekst under dem bærer indholdet.

export interface HowScene {
  question: string;
  chapter: string;
  chapterTitle: string;
  excerpt: string;
  listen: string;
  // Forbogstaver på dem, der lytter med.
  listeners: readonly string[];
}

// Lydbølgens søjler: højde i procent. Bevægelsen er .sv-voice fra toppens bølger.
const BARS = [30, 55, 80, 45, 95, 60, 35, 75, 100, 50, 70, 40, 85, 55, 30, 60];
const LISTENER_COLORS = ['bg-secondary', 'bg-accent', 'bg-base-300'];

function Stage({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="relative h-52 w-full max-w-[340px]">
      {children}
    </div>
  );
}

/** 1. Fortæl: Storvify spørger, og svaret er en stemme, ikke tekst. */
function TellScene({ scene }: { scene: HowScene }) {
  return (
    <Stage>
      <p className="absolute top-2 left-0 max-w-[230px] rounded-[22px_22px_22px_6px] bg-primary px-5 py-4 text-[17px] leading-snug font-medium text-primary-content shadow-[0_24px_40px_-24px_rgba(69,6,42,0.6)]">
        {scene.question}
      </p>
      <div className="absolute right-0 bottom-4 flex items-center gap-3 rounded-full border border-base-300 bg-[#fffdf9] py-2 pr-5 pl-2 shadow-[0_24px_40px_-26px_rgba(69,6,42,0.45)]">
        <span className="flex size-11 items-center justify-center rounded-full bg-secondary text-secondary-content">
          <MicIcon className="size-5" />
        </span>
        <span className="flex h-8 items-center gap-[3px]">
          {BARS.map((height, i) => (
            <span
              key={i}
              className="sv-voice w-[3px] rounded-full bg-primary"
              style={
                { height: `${height}%`, animationDelay: `${-i * 0.37}s` } satisfies CSSProperties
              }
            />
          ))}
        </span>
      </div>
    </Stage>
  );
}

/** 2. Saml: svaret er blevet til en side i bogen. */
function GatherScene({ scene }: { scene: HowScene }) {
  return (
    <Stage>
      <span className="absolute top-5 left-8 h-44 w-[236px] rotate-[4deg] rounded-[4px_12px_12px_4px] bg-base-200 shadow-[0_24px_40px_-26px_rgba(69,6,42,0.4)]" />
      <div className="absolute top-3 left-3 flex h-44 w-[236px] -rotate-2 flex-col gap-2 rounded-[4px_12px_12px_4px] border border-base-300 bg-[#fffdf9] px-6 py-5 shadow-[0_30px_50px_-28px_rgba(69,6,42,0.55)]">
        <span className="sv-muted text-xs">{scene.chapter}</span>
        <span className="font-display text-xl leading-tight font-bold text-primary">
          {scene.chapterTitle}
        </span>
        <span className="sv-muted text-[13px] leading-relaxed">{scene.excerpt}</span>
        <span className="mt-auto h-1.5 w-full rounded-full bg-base-200" />
        <span className="h-1.5 w-2/3 rounded-full bg-base-200" />
      </div>
    </Stage>
  );
}

/** 3. Del videre: bogen bliver hørt af familien. */
function ShareScene({ scene, bookTitle }: { scene: HowScene; bookTitle: string }) {
  return (
    <Stage>
      <span className="absolute top-3 left-4 h-44 w-[132px] translate-x-[5px] translate-y-[4px] rotate-[4deg] rounded-[4px_12px_12px_4px] bg-[repeating-linear-gradient(90deg,#fcf6ea_0_2px,#e9dcc6_2px_3px)] shadow-[0_30px_50px_-26px_rgba(69,6,42,0.55)]" />
      <div className="absolute top-3 left-4 flex h-44 w-[132px] rotate-[4deg] flex-col overflow-hidden rounded-[5px_12px_12px_5px] bg-linear-to-br from-[#ff665e] via-[#a41d4b] to-[#45062a] px-5 pt-8 text-[#fcf6ea]">
        <span className="absolute inset-y-0 left-0 w-4 bg-linear-to-r from-black/35 to-transparent" />
        <span className="relative font-display text-base leading-[1.15] font-bold text-balance">
          {bookTitle}
        </span>
        <span className="relative mt-3 h-px w-8 bg-[#fcf6ea]/50" />
      </div>
      <div className="absolute right-0 bottom-16 flex items-center gap-2.5 rounded-full bg-primary py-2 pr-5 pl-2 text-[15px] font-bold text-primary-content shadow-[0_24px_40px_-24px_rgba(69,6,42,0.7)]">
        <span className="flex size-9 items-center justify-center rounded-full bg-accent text-accent-content">
          <PlayIcon className="size-4 translate-x-px" />
        </span>
        {scene.listen}
      </div>
      <div className="absolute right-3 bottom-3 flex -space-x-2.5">
        {scene.listeners.map((initial, i) => (
          <span
            key={initial}
            className={`flex size-10 items-center justify-center rounded-full text-sm font-bold text-primary ring-[3px] ring-base-100 ${LISTENER_COLORS[i % LISTENER_COLORS.length]}`}
          >
            {initial}
          </span>
        ))}
      </div>
    </Stage>
  );
}

export function HowSteps({
  steps,
  scene,
  bookTitle,
}: {
  steps: readonly { title: string; body: string }[];
  scene: HowScene;
  bookTitle: string;
}) {
  const scenes = [
    <TellScene key="tell" scene={scene} />,
    <GatherScene key="gather" scene={scene} />,
    <ShareScene key="share" scene={scene} bookTitle={bookTitle} />,
  ];
  return (
    <ol className="relative grid gap-x-12 gap-y-14 lg:grid-cols-3">
      {/* Stemmens linje fra toppen løber videre gennem de tre trin. */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[84px] h-10 w-full max-lg:hidden"
        viewBox="0 0 1200 40"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M0 20 C 100 20, 130 6, 200 6 C 290 6, 300 34, 400 34 C 500 34, 510 8, 600 8 C 700 8, 700 32, 800 32 C 900 32, 910 12, 1000 12 C 1090 12, 1110 20, 1200 20"
          stroke="var(--color-secondary)"
          strokeWidth="2"
          opacity="0.45"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {steps.map((step, i) => (
        <li key={step.title} className="relative flex flex-col gap-4">
          {scenes[i]}
          <h3 className="font-display text-[26px] leading-tight font-bold tracking-[-0.01em] text-primary sm:text-[30px]">
            {step.title}
          </h3>
          <p className="sv-muted max-w-[38ch] text-lg">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}
