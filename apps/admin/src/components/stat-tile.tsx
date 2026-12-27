import type { ReactNode } from 'react';
import { Card } from './card';
import { Delta } from './delta';

type Props = {
  label: string;
  value: string;
  // Enheden står mindre og dæmpet ved siden af tallet.
  unit?: string;
  // Perioden og den før, til ændringen.
  change?: { total: number; previous: number };
  hint?: ReactNode;
  className?: string;
};

export function StatTile({ label, value, unit, change, hint, className = '' }: Props) {
  return (
    <Card className={className}>
      <h2 className="sv-eyebrow mb-2">{label}</h2>
      <Figure value={value} unit={unit} />
      {change ? (
        <Delta now={change.total} before={change.previous} className="mt-2" />
      ) : (
        hint && <p className="sv-muted mt-2 text-sm">{hint}</p>
      )}
    </Card>
  );
}

export function Figure({ value, unit }: { value: string; unit?: string }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className="sv-figure text-4xl">{value}</span>
      {unit && <span className="sv-muted text-base">{unit}</span>}
    </p>
  );
}
