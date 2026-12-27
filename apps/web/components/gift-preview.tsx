'use client';

import type { Locale } from '@storvify/shared';
import { useId, useState, type ReactNode } from 'react';
import { GiftCard, type GiftCardText } from '@/components/gift-card';
import { sampleGiftCode } from '@/lib/brand';
import type { content } from '@/lib/content';

type GiftText = (typeof content)[Locale]['gift'];

// Skriv navnene, og gavebeviset skifter med det samme. Navnene bliver på siden:
// de gemmes ikke og kommer ikke med i linket til købet.
export function GiftPreview({
  t,
  card,
  intro,
  children,
}: {
  t: GiftText;
  card: GiftCardText & { toName: string; fromName: string };
  intro: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const [to, setTo] = useState('');
  const [from, setFrom] = useState('');
  const toName = to.trim() || card.toName;
  const fromName = from.trim() || card.fromName;

  const fields = [
    { key: 'to', label: t.toLabel, value: to, set: setTo, placeholder: card.toName },
    { key: 'from', label: t.fromLabel, value: from, set: setFrom, placeholder: card.fromName },
  ];

  return (
    <div className="grid items-center gap-x-[clamp(40px,7vw,112px)] gap-y-12 lg:grid-cols-2">
      <div className="flex flex-col gap-8">
        {intro}
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.key} className="flex flex-col gap-2">
              <label htmlFor={`${id}-${field.key}`} className="text-base font-medium">
                {field.label}
              </label>
              <input
                id={`${id}-${field.key}`}
                value={field.value}
                onChange={(event) => field.set(event.target.value)}
                placeholder={field.placeholder}
                maxLength={24}
                autoComplete="off"
                className="sv-field h-14 text-xl placeholder:text-base-content/60"
              />
            </div>
          ))}
        </div>
        {children}
      </div>
      <GiftCard
        text={card}
        toName={toName}
        fromName={fromName}
        code={sampleGiftCode}
        label={t.cardLabel.replace('{to}', toName).replace('{from}', fromName)}
        className="mx-auto max-w-[620px] max-lg:order-first lg:-rotate-3"
      />
    </div>
  );
}
