import { useI18n } from '../i18n/i18n';
import { Meter } from './meter';

type Step = { label: string; value: number };

// Vandrette søjler fra første til sidste trin. Andelen af første trin står ved
// tallet, det samme som søjlens længde. Sidste trin er målet og har
// fremskridtsfarven.
export function Funnel({ steps, format }: { steps: Step[]; format: (n: number) => string }) {
  const { locale } = useI18n();
  const first = steps[0]?.value || 1;
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });

  return (
    <ol className="space-y-4 text-[15px]">
      {steps.map((step, i) => (
        <li key={step.label}>
          <div className="flex items-baseline justify-between gap-3">
            <span>{step.label}</span>
            <span className="flex items-baseline gap-3 tabular-nums">
              {i > 0 && <span className="sv-muted text-sm">{percent.format(step.value / first)}</span>}
              <span className="font-medium">{format(step.value)}</span>
            </span>
          </div>
          <Meter
            share={step.value / first}
            index={i}
            className="mt-2 h-2"
            fill={i === steps.length - 1 ? 'bg-(--chart-now)' : undefined}
          />
        </li>
      ))}
    </ol>
  );
}
