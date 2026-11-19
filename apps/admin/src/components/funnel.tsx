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
            <div className="flex items-baseline justify-between text-base">
              <span>{step.label}</span>
              <span className="font-bold tabular-nums">
                {format(step.value)}
              </span>
            </div>
            <div className="mt-2 h-3 rounded-full bg-base-300">
              <div
                className="h-3 min-w-3 rounded-full bg-[var(--chart-series)]"
                style={{ width: `${(step.value / first) * 100}%` }}
              />
            </div>
            {previous && (
              <p className="sv-muted mt-1.5 text-sm">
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
