'use client';

import type { Locale } from '@storvify/shared';
import { useState } from 'react';
import { SendIcon, ShuffleIcon } from '@/components/icons';
import type { content } from '@/lib/content';

type QuestionText = (typeof content)[Locale]['question'];

// Et af de spørgsmål, Storvify selv stiller, i en stor taleboble. Gæsten kan
// bladre og sende spørgsmålet videre med telefonens egen delemenu, eller få
// det kopieret, hvor browseren ikke har en.
export function QuestionCard({ t, questions }: { t: QuestionText; questions: string[] }) {
  const [index, setIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const question = questions[index]!;

  const next = () => {
    setIndex((i) => (i + 1) % questions.length);
    setCopied(false);
  };
  const send = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ text: question });
      } else {
        await navigator.clipboard.writeText(question);
        setCopied(true);
      }
    } catch {
      // Gæsten lukkede delemenuen, eller browseren sagde nej.
    }
  };

  return (
    <div className="flex flex-col gap-10">
      <div className="relative flex min-h-[260px] items-center rounded-[36px] bg-primary px-[clamp(24px,5vw,72px)] py-12 text-primary-content sm:min-h-[340px] lg:min-h-[400px]">
        <p
          key={index}
          aria-live="polite"
          className="sv-ask font-display text-[clamp(36px,6vw,88px)] leading-[1.04] font-bold tracking-[-0.025em] text-balance"
        >
          {question}
        </p>
        {/* Boblens hale. */}
        <svg
          aria-hidden="true"
          viewBox="0 0 48 32"
          className="absolute top-[calc(100%-1px)] left-14 h-8 w-12 fill-primary"
        >
          <path d="M0 0 H48 C 34 6 18 18 6 32 C 10 20 8 8 0 0 Z" />
        </svg>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
        <span aria-live="polite" className="text-base sm:mr-2">
          {copied ? t.copied : ''}
        </span>
        <button
          type="button"
          onClick={next}
          className="btn btn-lg h-14 border-0 bg-base-300 px-7 font-medium shadow-none hover:bg-base-300/70"
        >
          <ShuffleIcon className="size-5" />
          {t.next}
        </button>
        <button
          type="button"
          onClick={send}
          className="btn btn-secondary btn-lg h-14 px-7 font-bold shadow-none"
        >
          <SendIcon className="size-5" />
          {t.send}
        </button>
      </div>
    </div>
  );
}
