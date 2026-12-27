'use client';

import type { Locale } from '@storvify/shared';
import { useState, type ReactNode } from 'react';
import { BookCover } from '@/components/book-cover';
import type { content } from '@/lib/content';
import { bookLengths, bookPricing, extraPagesPrice } from '@/lib/pricing';

type LengthPickerText = (typeof content)[Locale]['pricePage']['picker'];

// Vælg bogens længde, og prisen regnes ud. Starter på grundprisen (10 sider).
// Bogen ved siden af bliver tykkere, jo flere sider man vælger.
export function LengthPicker({
  t,
  bookTitle,
  intro,
}: {
  t: LengthPickerText;
  bookTitle: string;
  intro: ReactNode;
}) {
  const [pages, setPages] = useState<number>(bookPricing.basePages);
  const extraPages = pages - bookPricing.basePages;
  const extraAmount = extraPagesPrice(extraPages);

  return (
    <div className="grid items-center gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="flex flex-col gap-10">
        {intro}
        <fieldset>
          <legend className="sr-only">{t.label}</legend>
          <div className="flex flex-wrap gap-3">
            {bookLengths.map((length) => (
              <button
                key={length}
                type="button"
                aria-pressed={length === pages}
                onClick={() => setPages(length)}
                className="btn h-13 rounded-full border-0 bg-base-300 px-7 text-lg font-medium shadow-none hover:bg-base-300/70 aria-pressed:bg-primary aria-pressed:font-bold aria-pressed:text-primary-content"
              >
                {length} {t.pages}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-2" aria-live="polite">
          <p className="flex items-baseline gap-3">
            <span className="font-display text-[clamp(64px,7vw,104px)] leading-[0.9] font-bold tracking-[-0.04em] tabular-nums">
              {bookPricing.base + extraAmount}
            </span>
            <span className="sv-muted text-xl">{t.currency}</span>
          </p>
          <p className="sv-muted">
            {extraPages === 0
              ? t.base
              : t.breakdown
                  .replace('{pages}', String(extraPages))
                  .replace('{amount}', String(extraAmount))}
          </p>
        </div>
      </div>
      <div className="flex justify-center pr-10 pb-10">
        <BookCover title={bookTitle} pages={pages} className="text-[clamp(14px,1.45vw,20px)]" />
      </div>
    </div>
  );
}
