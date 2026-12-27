import { useI18n } from '../i18n/i18n';
import { ArrowDownIcon, ArrowUpIcon } from './icons';

/** Ændringen mod forrige 30 dage. Retningen vises med en pil og fortegn, ikke kun farve. */
export function Delta({ now, before, className = '' }: { now: number; before: number; className?: string }) {
  const { t, locale } = useI18n();
  if (!before) return null;
  const change = (now - before) / before;
  const text = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
    signDisplay: 'exceptZero',
  }).format(change);
  return (
    <p className={`flex flex-wrap items-center gap-x-1.5 text-sm ${className}`}>
      {change > 0 && <ArrowUpIcon className="size-4" />}
      {change < 0 && <ArrowDownIcon className="size-4" />}
      <span className="font-bold tabular-nums">{text}</span>
      <span className="sv-muted">{t('kpi.vsPreviousPeriod')}</span>
    </p>
  );
}
