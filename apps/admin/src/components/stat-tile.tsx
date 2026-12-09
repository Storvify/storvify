import type { ReactNode } from 'react';
import { useI18n } from '../i18n/i18n';
import { Card } from './card';
import { ArrowDownIcon, ArrowUpIcon } from './icons';

type Props = { label: string; value: string; delta?: number; hint?: ReactNode };

// Retningen vises med en pil og tekst, ikke med farve alene.
export function StatTile({ label, value, delta, hint }: Props) {
  const { t, locale } = useI18n();
  const deltaText =
    delta === undefined
      ? undefined
      : new Intl.NumberFormat(locale, { style: 'percent', signDisplay: 'exceptZero' }).format(delta);

  return (
    <Card>
      <p className="sv-eyebrow">{label}</p>
      <p className="mt-2 text-4xl font-bold tracking-tight tabular-nums">{value}</p>
      {deltaText ? (
        <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm">
          {delta! > 0 && <ArrowUpIcon className="size-4" />}
          {delta! < 0 && <ArrowDownIcon className="size-4" />}
          <span className="font-bold tabular-nums">{deltaText}</span>
          <span className="sv-muted">{t('kpi.vsPreviousPeriod')}</span>
        </p>
      ) : (
        hint && <p className="sv-muted mt-2 text-sm">{hint}</p>
      )}
    </Card>
  );
}
