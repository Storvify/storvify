import { Meter } from './meter';

type Item = { label: string; value: number; note?: string };

// Vandrette søjler, der sammenligner kategorier, med tallet til højre.
// Søjlerne er i forhold til den største, så den fylder hele bredden. På smalle
// kort står søjlen under teksten, så navnet ikke skæres.
export function BarList({ items, format }: { items: Item[]; format: (n: number) => string }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <ul className="space-y-4 text-[15px]">
      {items.map((item, i) => (
        <li key={item.label}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0">
              {item.label}
              {item.note && <span className="sv-muted ml-2 text-sm">{item.note}</span>}
            </span>
            <span className="shrink-0 font-medium tabular-nums">{format(item.value)}</span>
          </div>
          <Meter share={item.value / max} index={i} className="mt-2 h-1.5" />
        </li>
      ))}
    </ul>
  );
}
