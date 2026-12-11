'use client';

import type { Locale } from '@storvify/shared';
import { useState } from 'react';
import type { content } from '@/lib/content';
import { bookLengths, bookPricing, extraPagesPrice } from '@/lib/pricing';

type LengthPickerText = (typeof content)[Locale]['pricePage']['picker'];

// Vælg bogens længde, og prisen regnes ud. Starter på grundprisen (10 sider).
export function LengthPicker({ t }: { t: LengthPickerText }) {
  const [pages, setPages] = useState<number>(bookPricing.basePages);
  const extraPages = pages - bookPricing.basePages;
  const extraAmount = extraPagesPrice(extraPages);

  return (
    <div className="flex flex-col gap-10">
      <fieldset>
        <legend className="sr-only">{t.label}</legend>
        <div className="flex flex-wrap gap-3">
          {bookLengths.map((length) => (
            <button
              key={length}
              type="button"
              aria-pressed={length === pages}
              onClick={() => setPages(length)}
              className="btn h-13 rounded-full border-base-300 bg-transparent px-6 text-lg font-medium shadow-none hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:font-bold aria-pressed:text-primary-content"
            >
              {length} {t.pages}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2" aria-live="polite">
        <p className="flex items-baseline gap-3">
          <span className="text-[56px] leading-none font-bold tracking-[-0.02em] tabular-nums">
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
  );
}
