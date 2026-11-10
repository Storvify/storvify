import { ApiError } from '@storvify/api-client';
import { ADMIN_PAGE_SIZE } from '@storvify/shared';
import type { ReactNode } from 'react';
import { useI18n } from '../i18n/i18n';
import { Card } from './card';

// Fælles stykker til feedback- og henvendelsessiderne.

export function formatDateTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}

/** Indlæsning eller fejl i stedet for siden. Null, når data er klar. */
export function LoadState({ pending, error }: { pending: boolean; error: unknown }) {
  const { t } = useI18n();
  if (pending) return <p className="text-sm text-stone-500 dark:text-stone-400">{t('support.loading')}</p>;
  if (!error) return null;
  const forbidden = error instanceof ApiError && error.status === 403;
  return (
    <Card>
      <p className="text-sm">{t(forbidden ? 'support.forbidden' : 'support.error')}</p>
    </Card>
  );
}

export function PageHeader({ title, lead }: { title: string; lead: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{lead}</p>
    </div>
  );
}

/** Række af filterknapper. Ruller vandret på en smal skærm i stedet for at bryde. */
export function FilterChips<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T | undefined; label: ReactNode }[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
}) {
  return (
    <div role="group" aria-label={label} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map((option) => (
        <button
          key={option.value ?? 'all'}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100 aria-pressed:bg-stone-900 aria-pressed:text-white aria-pressed:ring-stone-900 dark:text-stone-300 dark:ring-stone-700 dark:hover:bg-stone-800 dark:aria-pressed:bg-stone-100 dark:aria-pressed:text-stone-900 dark:aria-pressed:ring-stone-100"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export const selectClass = 'select w-full rounded-full sm:w-48';

/** "1–50 af 120" med forrige og næste. Skjult, når alt er på én side. */
export function Pager({ offset, total, onChange }: { offset: number; total: number; onChange: (offset: number) => void }) {
  const { t } = useI18n();
  if (total <= ADMIN_PAGE_SIZE) return null;
  const button =
    'rounded-full px-3 py-1.5 font-medium ring-1 ring-stone-200 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 dark:ring-stone-700 dark:hover:bg-stone-800';
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="tabular-nums text-stone-500 dark:text-stone-400">
        {t('support.pageOf', { from: offset + 1, to: Math.min(offset + ADMIN_PAGE_SIZE, total), total })}
      </span>
      <div className="flex gap-2">
        <button type="button" className={button} disabled={offset === 0} onClick={() => onChange(offset - ADMIN_PAGE_SIZE)}>
          {t('support.prev')}
        </button>
        <button
          type="button"
          className={button}
          disabled={offset + ADMIN_PAGE_SIZE >= total}
          onClick={() => onChange(offset + ADMIN_PAGE_SIZE)}
        >
          {t('support.next')}
        </button>
      </div>
    </div>
  );
}

/** Blå prik for ulæst, med tekst til skærmlæsere. */
export function UnreadDot() {
  const { t } = useI18n();
  return (
    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-blue-500">
      <span className="sr-only">{t('support.unread')}</span>
    </span>
  );
}
