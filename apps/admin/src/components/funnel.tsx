import { useState } from 'react';
import { useI18n } from '../i18n/i18n';

type Step = { label: string; value: number };

// Vandrette søjler fra besøg til betaling. Hover viser andelen af første trin,
// det samme som søjlens længde.
export function Funnel({ steps, format }: { steps: Step[]; format: (n: number) => string }) {
  const { locale } = useI18n();
  const [hover, setHover] = useState<number | null>(null);
  const first = steps[0]?.value || 1;
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });

  return (
    <ol className="space-y-5">
      {steps.map((step, i) => {
        const share = step.value / first;
        return (
          <li key={step.label} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
            <div className="flex items-baseline justify-between text-base">
              <span>{step.label}</span>
              <span className="font-bold tabular-nums">
                {format(step.value)}
              </span>
            </div>
            <div className="relative mt-2 h-3 rounded-full bg-base-300">
              <div
                className="h-3 min-w-3 rounded-full bg-[var(--chart-series)]"
                style={{
                  width: `${share * 100}%`,
                  opacity: hover === null || hover === i ? 1 : 0.55,
                }}
              />
              {/* daisyUI's tooltip, ligesom i de andre diagrammer. Den står midt
                  over rækken, så den altid er inde i kortet og har pilen i midten. */}
              {hover === i && (
                <div
                  className="tooltip tooltip-open pointer-events-none absolute left-1/2 top-0 size-0"
                  data-tip={`${step.label}: ${percent.format(share)}`}
                />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
