type Item = { label: string; value: number; note?: string };

// Vandrette søjler, der sammenligner kategorier, med tallet til højre.
// Søjlerne er i forhold til den største, så den fylder hele bredden.
export function BarList({ items, format }: { items: Item[]; format: (n: number) => string }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <ul className="space-y-4 text-[15px]">
      {items.map((item) => (
        <li key={item.label} className="grid grid-cols-[minmax(0,11rem)_1fr_3rem] items-center gap-3">
          <span className="min-w-0">
            <span className="block truncate">{item.label}</span>
            {item.note && <span className="sv-muted block text-sm">{item.note}</span>}
          </span>
          <span className="h-2.5 overflow-hidden rounded-full bg-base-300">
            <span
              className="block h-full rounded-full bg-[var(--chart-series)]"
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </span>
          <span className="text-right font-bold tabular-nums">{format(item.value)}</span>
        </li>
      ))}
    </ul>
  );
}
