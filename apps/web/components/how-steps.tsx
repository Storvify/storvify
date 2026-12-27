import type { Locale } from '@storvify/shared';
import type { ReactNode } from 'react';
import { BookCover } from '@/components/book-cover';
import { MicIcon, PlayIcon } from '@/components/icons';
import type { content } from '@/lib/content';

type How = (typeof content)[Locale]['how'];

// Trin som små scener: et spørgsmål og et svar med stemmen, svaret som en side
// i bogen, og bogen, der kan høres. Stemmens streg løber gennem dem fra lg.
// Scenerne er pynt; teksten under dem bærer indholdet. Gavesiden bruger de
// samme scener med gavebeviset først.

// Lydbølgens søjler: højde i procent.
const bars = [30, 55, 80, 45, 95, 60, 35, 75, 100, 50, 70, 40, 85, 55, 30, 60, 90, 45, 65, 35];

type Scene = How['scene'];

export function TalkScene({ scene }: { scene: Scene }) {
  return (
    <>
      <p className="absolute top-3 left-0 max-w-[270px] rounded-[24px_24px_24px_6px] bg-primary px-6 py-5 font-display text-[26px] leading-[1.15] font-bold text-primary-content">
        {scene.question}
      </p>
      <div className="absolute bottom-5 left-10 flex items-center gap-4 rounded-full bg-[#fffdf9] py-2.5 pr-7 pl-2.5 shadow-[0_20px_32px_-20px_rgba(69,6,42,0.4)]">
        <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-secondary-content">
          <MicIcon className="size-6" />
        </span>
        <span className="flex h-9 items-center gap-1">
          {bars.map((height, i) => (
            <span
              key={i}
              className="w-[3px] rounded-full bg-primary"
              style={{ height: `${height}%` }}
            />
          ))}
        </span>
      </div>
    </>
  );
}

function PageScene({ scene }: { scene: Scene }) {
  return (
    <div className="absolute top-3 left-0 flex h-[264px] w-[288px] -rotate-2 flex-col rounded-[4px_14px_14px_4px] bg-[#fffdf9] px-8 py-7 font-book shadow-[0_28px_40px_-26px_rgba(69,6,42,0.45)] lg:left-4">
      <span className="sv-muted text-[15px]">{scene.chapter}</span>
      <span className="mt-1 text-[25px] leading-tight font-medium">{scene.chapterTitle}</span>
      <span className="mt-4 text-[19px] leading-[1.6]">{scene.excerpt}</span>
    </div>
  );
}

export function BookScene({ scene, bookTitle }: { scene: Scene; bookTitle: string }) {
  return (
    <>
      <BookCover title={bookTitle} className="top-2 left-2 rotate-3 text-[13px] lg:left-6" />
      <div className="absolute bottom-6 left-[132px] flex items-center gap-3 rounded-full bg-primary py-2 pr-6 pl-2 text-[17px] font-bold text-primary-content shadow-[0_20px_32px_-20px_rgba(69,6,42,0.6)] whitespace-nowrap lg:left-[92px] xl:left-[150px]">
        <span className="flex size-11 flex-none items-center justify-center rounded-full bg-accent text-accent-content">
          <PlayIcon className="size-5 translate-x-px" />
        </span>
        {scene.listen}
      </div>
    </>
  );
}

export function HowSteps({ steps, scene, bookTitle }: How & { bookTitle: string }) {
  return (
    <SceneSteps
      steps={steps}
      line="M150 150 H262 C 292 150, 290 92, 316 92 C 342 92, 338 132, 364 132 C 392 132, 396 84, 440 84 H 640 C 690 84, 700 52, 740 52 C 780 52, 800 76, 850 76 H 940"
      scenes={[
        <TalkScene key="talk" scene={scene} />,
        <PageScene key="page" scene={scene} />,
        <BookScene key="book" scene={scene} bookTitle={bookTitle} />,
      ]}
    />
  );
}

/** line er stregen i et felt på 1200 x 160, der strækkes ud over de tre scener. */
export function SceneSteps({
  steps,
  scenes,
  line,
}: {
  steps: readonly { title: string; body: string }[];
  scenes: ReactNode[];
  line: string;
}) {
  return (
    <ol className="relative grid gap-x-[clamp(32px,4.5vw,72px)] gap-y-16 lg:grid-cols-3">
      {/* Stregen kommer ud af stemmen og løber hen til bogen. */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[72px] h-[160px] w-full max-lg:hidden"
        viewBox="0 0 1200 160"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d={line}
          stroke="var(--color-secondary)"
          strokeWidth="3"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {steps.map((step, i) => (
        <li key={step.title} className="relative flex flex-col gap-8">
          <div aria-hidden="true" className="relative h-[290px] w-full">
            {scenes[i]}
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-display text-[clamp(26px,2.4vw,34px)] leading-tight font-bold tracking-[-0.02em]">
              {step.title}
            </h3>
            <p className="sv-muted max-w-[40ch]">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
