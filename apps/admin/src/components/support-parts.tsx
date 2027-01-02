import { hasStatus } from '@storvify/api-client';
import { ADMIN_PAGE_SIZE } from '@storvify/shared';
import type { ReactNode } from 'react';
import { useI18n } from '../i18n/i18n';
import { Card } from './card';
import { CheckIcon, FilterIcon } from './icons';

// Fælles stykker til siderne i admin.

export function formatDateTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  );
}

/**
 * Fejllinjen efter en handling, der ikke lykkedes. Kun når show er sand.
 * className er til placeringen i rækken (fx mr-auto).
 */
export function MutationError({ show, className = '' }: { show: boolean; className?: string }) {
  const { t } = useI18n();
  if (!show) return null;
  return <p className={`text-[15px] text-error ${className}`.trim()}>{t('support.error')}</p>;
}

/** Skelettet, mens data hentes, eller fejlen i stedet for siden. Null, når data er klar. */
export function LoadState({
  pending,
  error,
  skeleton,
}: {
  pending: boolean;
  error: unknown;
  skeleton: ReactNode;
}) {
  const { t } = useI18n();
  if (pending) return skeleton;
  if (!error) return null;
  const forbidden = hasStatus(error, 403);
  return (
    <Card>
      <p>{t(forbidden ? 'support.forbidden' : 'support.error')}</p>
    </Card>
  );
}

/**
 * Toppen af en side uden faner i menuen. Har siden sine egne faner, står de i
 * titlens sted ligesom i SectionHeader, og titlen er kun til skærmlæsere.
 */
export function PageHeader({
  title,
  lead,
  action,
  tabs,
}: {
  title: string;
  lead?: ReactNode;
  action?: ReactNode;
  tabs?: ReactNode;
}) {
  return (
    <header data-page-head>
      {tabs && <h1 className="sr-only">{title}</h1>}
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-4">
        {tabs ?? <h1 className="sv-display text-3xl sm:text-[34px]">{title}</h1>}
        {action}
      </div>
      {lead && <div className={`sv-muted max-w-2xl ${tabs ? 'mt-4' : 'mt-2 sm:mt-1'}`}>{lead}</div>}
    </header>
  );
}

/**
 * Filterknappen til højre for et søgefelt: et filterikon i fast størrelse, der
 * åbner en lille menu, så knappen ikke vokser med det valgte ord. En prik på
 * knappen viser, at et filter er valgt. Samme hjørner som felterne, men en
 * flade i stedet for en kant (knapper har aldrig en kant). className sætter
 * størrelsen, så den passer til søgefeltets højde.
 */
export function FilterButton<T extends string>({
  label,
  options,
  value,
  onChange,
  className = 'size-11',
}: {
  label: string;
  options: { value: T | undefined; label: string }[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
  className?: string;
}) {
  const chosen = options.find((option) => option.value === value && value !== undefined);
  const choose = (option: T | undefined) => {
    onChange(option);
    // Menuen er en daisyUI-dropdown, der lukker, når fokus forlader den.
    (document.activeElement as HTMLElement | null)?.blur();
  };

  return (
    <div className="dropdown dropdown-end shrink-0">
      <button
        type="button"
        tabIndex={0}
        aria-label={chosen ? `${label}: ${chosen.label}` : label}
        title={label}
        className={`relative inline-flex items-center justify-center rounded-[var(--radius-input)] bg-base-300 transition-colors hover:bg-base-300/70 ${className}`}
      >
        <FilterIcon className="size-[18px]" />
        {chosen && (
          <span aria-hidden className="absolute right-2 top-2 size-2 rounded-full bg-secondary" />
        )}
      </button>
      <ul
        tabIndex={0}
        className="dropdown-content menu z-20 mt-2 w-56 rounded-box border border-line bg-base-200 p-1.5 shadow-(--shadow-menu)"
      >
        <li className="menu-title px-3 pb-1 pt-1.5 text-[12px] font-bold uppercase tracking-wider">
          {label}
        </li>
        {options.map((option) => (
          <li key={option.value ?? 'all'}>
            <button
              type="button"
              aria-pressed={option.value === value}
              onClick={() => choose(option.value)}
              className="flex justify-between"
            >
              {option.label}
              {option.value === value && <CheckIcon className="size-4" />}
            </button>
          </li>
        ))}
      </ul>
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
    <div
      role="group"
      aria-label={label}
      className="-mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
    >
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
// I en dialog er fladen selv base-200, så knappen får en kant for at kunne ses.
export const chipClass =
  'inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-selector border border-transparent in-[[role=dialog]]:border-line bg-base-200 px-4 text-[15px] transition-colors hover:bg-base-300 aria-pressed:bg-primary/15 aria-pressed:font-medium aria-pressed:text-base-content';

// Valgt: tonet flade og flueben. Fravalgt: dæmpet med en tom cirkel. Den
// fulde primary-flade er kun til knappen, der udfører handlingen.
export const toggleChip =
  'flex h-11 items-center gap-2 rounded-full bg-base-300/60 px-4 text-[15px] text-(--muted) transition-colors hover:text-base-content aria-pressed:bg-primary/15 aria-pressed:font-medium aria-pressed:text-base-content disabled:opacity-50';

/**
 * Knap til en handling, der ikke er den primære: en blød flade uden kant.
 * Knapper har aldrig en kant (docs/STYLEGUIDE.md); en mindre vigtig knap er
 * btn-ghost, en vigtigere softButton eller btn-primary.
 */
export const softButton = 'btn border-0 bg-base-300 hover:bg-base-300/70';

/** Lille mærkat til status, emne og type. */
export const badgeClass =
  'inline-flex h-6 items-center whitespace-nowrap rounded-selector px-2.5 text-[13px]';

/** Fejl og advarsler: koral kant, fordi designsystemet ikke har statusfarver endnu. */
export const alertClass =
  'flex items-center gap-2 rounded-xl border border-dashed border-secondary px-3 py-2 text-[15px]';

/** "1–50 af 120" med forrige og næste. Skjult, når alt er på én side. */
export function Pager({
  offset,
  total,
  onChange,
}: {
  offset: number;
  total: number;
  onChange: (offset: number) => void;
}) {
  const { t } = useI18n();
  if (total <= ADMIN_PAGE_SIZE) return null;
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="sv-muted tabular-nums">
        {t('support.pageOf', {
          from: offset + 1,
          to: Math.min(offset + ADMIN_PAGE_SIZE, total),
          total,
        })}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          className={softButton}
          disabled={offset === 0}
          onClick={() => onChange(offset - ADMIN_PAGE_SIZE)}
        >
          {t('support.prev')}
        </button>
        <button
          type="button"
          className={softButton}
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
