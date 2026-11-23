import { ApiError } from '@storvify/api-client';
import { ADMIN_PAGE_SIZE } from '@storvify/shared';
import type { ReactNode } from 'react';
import { useI18n } from '../i18n/i18n';
import { Card } from './card';

// Fælles stykker til siderne i admin.

export function formatDateTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}

/** Skelettet, mens data hentes, eller fejlen i stedet for siden. Null, når data er klar. */
export function LoadState({ pending, error, skeleton }: { pending: boolean; error: unknown; skeleton: ReactNode }) {
  const { t } = useI18n();
  if (pending) return skeleton;
  if (!error) return null;
  const forbidden = error instanceof ApiError && error.status === 403;
  return (
    <Card>
      <p>{t(forbidden ? 'support.forbidden' : 'support.error')}</p>
    </Card>
  );
}

export function PageHeader({ title, lead, action }: { title: string; lead?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1.5">
        <h1 className="sv-display text-3xl sm:text-[34px]">{title}</h1>
        {lead && <p className="sv-muted max-w-2xl">{lead}</p>}
      </div>
      {action}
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
          className={chipClass}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Filterknap: base-200 med kant. Valgt får den en blød tone af primary og
 * en tydeligere kant i stedet for fuld primary, som i mørk tilstand er næsten
 * hvid og lyser for meget.
 */
export const chipClass =
  'inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-selector border border-base-300 bg-base-200 px-4 text-[15px] transition-colors hover:border-base-content/40 aria-pressed:border-primary/50 aria-pressed:bg-primary/15 aria-pressed:font-medium aria-pressed:text-base-content';

/** Lille mærkat til status, emne og type. */
export const badgeClass = 'inline-flex h-6 items-center whitespace-nowrap rounded-selector px-2.5 text-[13px]';

/** Fejl og advarsler: koral kant, fordi designsystemet ikke har statusfarver endnu. */
export const alertClass = 'flex items-center gap-2 rounded-xl border border-dashed border-secondary px-3 py-2 text-[15px]';

export const selectClass = 'select w-full sm:w-52';

/** "1–50 af 120" med forrige og næste. Skjult, når alt er på én side. */
export function Pager({ offset, total, onChange }: { offset: number; total: number; onChange: (offset: number) => void }) {
  const { t } = useI18n();
  if (total <= ADMIN_PAGE_SIZE) return null;
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="sv-muted tabular-nums">
        {t('support.pageOf', { from: offset + 1, to: Math.min(offset + ADMIN_PAGE_SIZE, total), total })}
      </span>
      <div className="flex gap-2">
        <button type="button" className="btn btn-outline" disabled={offset === 0} onClick={() => onChange(offset - ADMIN_PAGE_SIZE)}>
          {t('support.prev')}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          disabled={offset + ADMIN_PAGE_SIZE >= total}
          onClick={() => onChange(offset + ADMIN_PAGE_SIZE)}
        >
          {t('support.next')}
        </button>
      </div>
    </div>
  );
}

/** Koral prik for ulæst, med tekst til skærmlæsere. */
export function UnreadDot() {
  const { t } = useI18n();
  return (
    <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-secondary">
      <span className="sr-only">{t('support.unread')}</span>
    </span>
  );
}
