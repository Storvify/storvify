import { useId, useRef, type CSSProperties } from 'react';
import { DayPicker } from 'react-day-picker';
import { da, enGB } from 'react-day-picker/locale';
import { useI18n } from '../i18n/i18n';
import { CalendarIcon } from './icons';

// Samme vælger som kundens i appen (apps/app/src/components/ui/date-picker.tsx).

// "YYYY-MM-DD" <-> en Date ved midnat lokal tid, som DayPicker regner i.
function toDate(day: string): Date {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  return new Date(year, month - 1, date);
}
function toDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Datovælger med daisyUI's kalender (react-day-picker) i en popover. Knappen
 * viser datoen skrevet ud; ugen starter mandag. Værdien er "YYYY-MM-DD".
 */
export function DatePicker({
  id,
  value,
  min,
  max,
  onChange,
}: {
  id?: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (day: string) => void;
}) {
  const { locale } = useI18n();
  const popover = useRef<HTMLDivElement>(null);
  // useId giver ":r1:"; anchor-name skal være et gyldigt navn.
  const name = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const popoverId = `date-${name}`;
  const selected = toDate(value);
  const first = min ? toDate(min) : undefined;
  const last = max ? toDate(max) : undefined;

  return (
    <>
      <button
        id={id}
        type="button"
        popoverTarget={popoverId}
        className="input flex w-full items-center justify-between gap-2 text-left"
        style={{ anchorName: `--${popoverId}` } as CSSProperties}
      >
        <span className="truncate">
          {new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
            new Date(`${value}T00:00:00Z`),
          )}
        </span>
        <CalendarIcon className="size-5 shrink-0 opacity-70" />
      </button>
      <div
        ref={popover}
        id={popoverId}
        popover="auto"
        className="dropdown rounded-box bg-base-100 shadow-lg"
        // Uden plads under feltet åbner kalenderen over det i stedet.
        style={{ positionAnchor: `--${popoverId}`, positionTryFallbacks: 'flip-block' } as CSSProperties}
      >
        <DayPicker
          className="react-day-picker"
          mode="single"
          required
          locale={locale === 'da' ? da : enGB}
          weekStartsOn={1}
          selected={selected}
          defaultMonth={selected}
          startMonth={first}
          endMonth={last}
          disabled={[...(first ? [{ before: first }] : []), ...(last ? [{ after: last }] : [])]}
          onSelect={(date) => {
            onChange(toDay(date));
            popover.current?.hidePopover();
          }}
        />
      </div>
    </>
  );
}
