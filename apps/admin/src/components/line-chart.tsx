import { useState } from 'react';
import { useWidth } from './use-width';

type Point = { label: string; value: number };
type Props = { points: Point[]; format: (n: number) => string; ariaLabel: string };

const HEIGHT = 220;
const PAD = { top: 12, right: 12, bottom: 28, left: 40 };

export function LineChart({ points, format, ariaLabel }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const max = niceMax(Math.max(...points.map((p) => p.value)));
  const innerW = Math.max(width - PAD.left - PAD.right, 0);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length > 1 ? (i / (points.length - 1)) * innerW : 0);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join('');
  const area = `${line}L${x(points.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;
  const ticks = [0, max / 2, max];
  const xLabels = [0, Math.floor((points.length - 1) / 2), points.length - 1];
  const active = hover === null ? null : points[hover];

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left - PAD.left) / innerW;
    setHover(Math.min(points.length - 1, Math.max(0, Math.round(ratio * (points.length - 1)))));
  }

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={ariaLabel}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          className="block touch-none"
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke={tick === 0 ? 'var(--chart-axis)' : 'var(--chart-grid)'}
              />
              <text
                x={PAD.left - 8}
                y={y(tick)}
                dy="0.32em"
                textAnchor="end"
                className="fill-[var(--chart-muted)] text-[11px] tabular-nums"
              >
                {format(tick)}
              </text>
            </g>
          ))}
          {xLabels.map((i, n) => (
            <text
              key={i}
              x={x(i)}
              y={HEIGHT - 8}
              textAnchor={n === 0 ? 'start' : n === xLabels.length - 1 ? 'end' : 'middle'}
              className="fill-[var(--chart-muted)] text-[11px]"
            >
              {points[i]?.label}
            </text>
          ))}
          <path d={area} fill="var(--chart-series)" fillOpacity={0.1} />
          <path
            d={line}
            fill="none"
            stroke="var(--chart-series)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {active && hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={y(0)} stroke="var(--chart-axis)" />
              <circle
                cx={x(hover)}
                cy={y(active.value)}
                r={4}
                fill="var(--chart-series)"
                stroke="var(--chart-surface)"
                strokeWidth={2}
              />
            </g>
          )}
        </svg>
      )}
      {active && hover !== null && (
        <Tooltip
          left={x(hover)}
          top={y(active.value)}
          width={width}
          label={active.label}
          value={format(active.value)}
        />
      )}
    </div>
  );
}

export function Tooltip({
  left,
  top,
  width,
  label,
  value,
}: {
  left: number;
  top: number;
  width: number;
  label: string;
  value: string;
}) {
  // Hold boksen inden for grafen i begge sider.
  const clamped = Math.min(Math.max(left, 60), width - 60);
  return (
    <div
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg bg-stone-900 px-3 py-2 text-xs text-white shadow-sm dark:bg-stone-100 dark:text-stone-900"
      style={{ left: clamped, top: top - 10 }}
    >
      <div className="text-stone-300 dark:text-stone-600">{label}</div>
      <div className="font-medium tabular-nums">{value}</div>
    </div>
  );
}

// Runder toppen af aksen op til et pænt tal (1, 2 eller 5 gange en tierpotens).
export function niceMax(value: number) {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((s) => s * power >= value) ?? 10;
  return step * power;
}
