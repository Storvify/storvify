import { useI18n } from '../i18n/i18n';
import { Card } from './card';

type Props = { label: string; value: string; delta?: number; hint?: string };

export function StatTile({ label, value, delta, hint }: Props) {
  const { t, locale } = useI18n();
  const deltaText =
    delta === undefined
      ? hint
      : t('kpi.vsPrevious', {
          delta: new Intl.NumberFormat(locale, {
            style: 'percent',
            signDisplay: 'exceptZero',
          }).format(delta),
        });

  return (
    <Card>
      <p className="text-sm text-stone-500 dark:text-stone-400">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
        {value}
      </p>
      {deltaText && (
        <p
          className={`mt-2 text-xs ${
            delta !== undefined && delta > 0
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-stone-500 dark:text-stone-400'
          }`}
        >
          {delta !== undefined && delta > 0 && <span aria-hidden>↑ </span>}
          {delta !== undefined && delta < 0 && <span aria-hidden>↓ </span>}
          {deltaText}
        </p>
      )}
    </Card>
  );
}
