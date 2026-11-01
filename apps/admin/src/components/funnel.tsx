import { useI18n } from '../i18n/i18n';

type Step = { label: string; value: number };

// Vandrette søjler fra besøg til betaling, hver med andelen af trinnet før.
export function Funnel({ steps, format }: { steps: Step[]; format: (n: number) => string }) {
  const { t, locale } = useI18n();
  const first = steps[0]?.value || 1;
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });

  return (
    <ol className="space-y-5">
      {steps.map((step, i) => {
        const previous = steps[i - 1];
        return (
          <li key={step.label}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-stone-700 dark:text-stone-200">{step.label}</span>
              <span className="font-medium tabular-nums text-stone-900 dark:text-stone-50">
                {format(step.value)}
              </span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-stone-100 dark:bg-stone-800">
              <div
                className="h-2 rounded-full bg-[var(--chart-series)]"
                style={{ width: `${Math.max((step.value / first) * 100, 1)}%` }}
              />
            </div>
            {previous && (
              <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
                {t('chart.funnelOfPrevious', {
                  share: percent.format(step.value / (previous.value || 1)),
                })}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
