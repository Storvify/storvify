type Slice = { label: string; value: number; color: string };

const SIZE = 160;
const STROKE = 22;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
// Mellemrum mellem skiverne i px langs ringen, så de ikke flyder sammen.
const GAP = 3;

// Dele af en helhed med totalen i midten. Navn, tal og procent står ved siden
// af, så farven aldrig er det eneste, der skiller skiverne ad.
export function Donut({
  slices,
  total,
  caption,
  format,
  ariaLabel,
}: {
  slices: Slice[];
  total: string;
  caption: string;
  format: (n: number) => string;
  ariaLabel: string;
}) {
  const sum = slices.reduce((acc, slice) => acc + slice.value, 0);
  const visible = slices.filter((slice) => slice.value > 0);
  const gap = visible.length > 1 ? GAP : 0;
  const percent = (value: number) => (sum ? Math.round((value / sum) * 100) : 0);

  // Hver skive starter, hvor de foregående slutter.
  const arcs = visible.map((slice, i) => ({
    slice,
    length: (slice.value / sum) * CIRCUMFERENCE,
    start: (visible.slice(0, i).reduce((acc, s) => acc + s.value, 0) / sum) * CIRCUMFERENCE,
  }));

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="size-48 shrink-0 sm:size-52"
        role="img"
        aria-label={ariaLabel}
      >
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          className="stroke-base-300"
        />
        <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
          {arcs.map(({ slice, length, start }) => {
            const dash = Math.max(length - gap, 0);
            return (
              <circle
                key={slice.label}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke={slice.color}
                strokeWidth={STROKE}
                strokeDasharray={`${dash} ${CIRCUMFERENCE - dash}`}
                strokeDashoffset={-start}
              >
                <title>{`${slice.label}: ${format(slice.value)} (${percent(slice.value)} %)`}</title>
              </circle>
            );
          })}
        </g>
        <text
          x="50%"
          y="46%"
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-base-content font-display text-[26px] font-bold"
        >
          {total}
        </text>
        <text
          x="50%"
          y="62%"
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-[var(--chart-muted)] text-[11px]"
        >
          {caption}
        </text>
      </svg>
      <ul className="w-full space-y-4 text-[15px]">
        {slices.map((slice) => (
          <li key={slice.label} className="flex items-start gap-3">
            <span className="mt-1.5 size-3 shrink-0 rounded-full" style={{ background: slice.color }} />
            <span className="min-w-0 flex-1">
              <span className="block">{slice.label}</span>
              <span className="sv-muted block text-sm tabular-nums">{percent(slice.value)} %</span>
            </span>
            <span className="text-right font-bold tabular-nums">{format(slice.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
