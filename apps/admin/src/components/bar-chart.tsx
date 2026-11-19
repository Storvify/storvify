import { useState } from 'react';
import { useWidth } from './use-width';

type Bar = { label: string; tooltipLabel: string; value: number };
type Props = { bars: Bar[]; format: (n: number) => string; ariaLabel: string };

const HEIGHT = 220;
const PAD = { top: 12, right: 12, bottom: 30, left: 44 };
const MAX_BAR = 32;
const RADIUS = 6;

export function BarChart({ bars, format, ariaLabel }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const max = niceMax(Math.max(...bars.map((b) => b.value)));
  const innerW = Math.max(width - PAD.left - PAD.right, 0);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const band = innerW / bars.length;
  const barW = Math.min(MAX_BAR, band - 2);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const cx = (i: number) => PAD.left + band * i + band / 2;
  const active = hover === null ? null : bars[hover];

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={ariaLabel} className="block">
          {[0, max / 2, max].map((tick) => (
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
                className="fill-[var(--chart-muted)] text-[13px] tabular-nums"
              >
                {format(tick)}
              </text>
            </g>
          ))}
          {bars.map((bar, i) => (
            <g
              key={bar.label}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
            >
              {/* Usynligt felt over hele båndet, så hover rammer let. */}
              <rect
                x={PAD.left + band * i}
                y={PAD.top}
                width={band}
                height={innerH}
                fill="transparent"
              />
              <path
                d={columnPath(cx(i) - barW / 2, y(bar.value), barW, y(0) - y(bar.value))}
                fill="var(--chart-series)"
                opacity={hover === null || hover === i ? 1 : 0.55}
              />
              {(i === 0 || i === bars.length - 1 || i % 3 === 0) && (
                <text
                  x={cx(i)}
                  y={HEIGHT - 8}
                  textAnchor="middle"
                  className="fill-[var(--chart-muted)] text-[13px]"
                >
                  {bar.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      )}
      {active && hover !== null && (
        <Tooltip
          left={cx(hover)}
          top={y(active.value)}
          width={width}
          label={active.tooltipLabel}
          value={format(active.value)}
        />
      )}
    </div>
  );
}

// Søjle med runde hjørner i toppen og flad bund mod grundlinjen.
function columnPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(RADIUS, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function Tooltip({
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
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-xl bg-neutral px-3 py-2 text-[13px] text-neutral-content shadow-lg"
      style={{ left: clamped, top: top - 10 }}
    >
      <div className="text-neutral-content/80">{label}</div>
      <div className="font-medium tabular-nums">{value}</div>
    </div>
  );
}

// Runder toppen af aksen op til et pænt tal (1, 2 eller 5 gange en tierpotens).
function niceMax(value: number) {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((s) => s * power >= value) ?? 10;
  return step * power;
}
