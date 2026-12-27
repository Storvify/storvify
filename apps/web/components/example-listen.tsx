'use client';

import { useState } from 'react';
import type { LandingExample, Locale } from '@storvify/shared';
import { ExamplePlayer } from '@/components/example-player';
import { ShieldIcon } from '@/components/icons';
import type { content } from '@/lib/content';
import { h2 } from '@/lib/layout';

// Deler efter punktum, spørgsmålstegn, udråbstegn og kolon (evt. med citationstegn),
// når næste ord har stort begyndelsesbogstav. Tiderne i example.json følger den deling.
const SENTENCE_BREAK = /(?<=[.?!:]"?)\s+(?="?[A-ZÆØÅ])/;

// "Hør et eksempel": afspilleren og uddraget sat som en side i bogen, med en
// streg under den sætning, der læses op.
export function ExampleListen({
  t,
  heading,
  lead,
  consent,
  example,
  times,
  src,
}: {
  t: (typeof content)[Locale]['example']['player'];
  heading: string;
  lead: string;
  consent: string;
  example: LandingExample[Locale];
  times?: number[];
  src: string;
}) {
  const [time, setTime] = useState(0);
  const paragraphs = example.paragraphs.map((paragraph) => paragraph.split(SENTENCE_BREAK));
  const follow = times?.length === paragraphs.flat().length ? times : undefined;
  // Den sidste sætning har ingen næste start; den får en anslået længde.
  const progress = (i: number) => {
    if (!follow || time <= follow[i]! || time >= (follow[i + 1] ?? Infinity)) return 0;
    const end = follow[i + 1] ?? follow[i]! + 1;
    return Math.min(1, (time - follow[i]!) / (end - follow[i]!));
  };
  let index = 0;

  return (
    <div className="grid items-start gap-x-16 gap-y-10 rounded-[28px] bg-primary px-[clamp(16px,4.5vw,64px)] py-[clamp(32px,4.5vw,64px)] text-primary-content sm:rounded-[36px] xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 xl:max-w-none">
        <h2 className={h2}>{heading}</h2>
        <p className="sv-muted">{lead}</p>
        <ExamplePlayer t={t} example={example} src={src} onTime={setTime} />
        <p className="sv-muted flex items-start gap-3 text-base">
          <ShieldIcon className="mt-0.5 size-6 flex-none" />
          <span>{consent}</span>
        </p>
      </div>
      <article className="mx-auto w-full max-w-2xl rounded-[6px_22px_22px_6px] bg-[#fffdf9] px-[clamp(24px,4vw,56px)] py-[clamp(32px,4vw,56px)] font-book text-base-content xl:max-w-none">
        <p className="sv-muted">{example.chapter}</p>
        <h3 className="mt-2 text-[clamp(28px,2.6vw,38px)] leading-tight font-medium">
          {example.title}
        </h3>
        <div className="mt-6 flex max-w-[58ch] flex-col gap-4 text-xl leading-[1.65]">
          {paragraphs.map((sentences, n) => (
            <p key={n}>
              {sentences.map((sentence) => {
                const i = index++;
                return (
                  // Stregen er en baggrund, så den løber videre fra linje til linje.
                  <span key={i}>
                    <span
                      className="bg-linear-to-r from-secondary to-secondary bg-left-bottom bg-no-repeat pb-0.5"
                      style={{ backgroundSize: `${progress(i) * 100}% 2px` }}
                    >
                      {sentence}
                    </span>{' '}
                  </span>
                );
              })}
            </p>
          ))}
        </div>
      </article>
    </div>
  );
}
