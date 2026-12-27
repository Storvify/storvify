import { useInView } from 'motion/react';
import { useId, useRef, useState } from 'react';

type Slice = { label: string; value: number; color: string };

const SIZE = 160;
const STROKE = 25;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
// Bredden på stregerne mellem skiverne, så de ikke flyder sammen.
const GAP = 5;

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
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.3 });
  const mask = useId();
  const [hover, setHover] = useState<number | null>(null);
  const sum = slices.reduce((acc, slice) => acc + slice.value, 0);
  const visible = slices.filter((slice) => slice.value > 0);
  const percent = (value: number) => (sum ? Math.round((value / sum) * 100) : 0);

  // Hver skive starter, hvor de foregående slutter.
  const arcs = visible.map((slice, i) => ({
    slice,
    length: (slice.value / sum) * CIRCUMFERENCE,
    start: (visible.slice(0, i).reduce((acc, s) => acc + s.value, 0) / sum) * CIRCUMFERENCE,
  }));

  // Tooltip'en sidder midt på skiven. Ringen er drejet en kvart omgang, så den
  // starter i toppen; derfor trækkes en kvart omgang fra vinklen.
  const active = hover === null ? undefined : arcs[hover];
  const anchor = active ? (((active.start + active.length / 2) / CIRCUMFERENCE) * 2 - 0.5) * Math.PI : null;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div ref={ref} data-seen={seen} className="relative shrink-0">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="block size-48 sm:size-52"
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
          {/* Ringen tegnes med uret fra toppen: masken er en streg, der bliver længere. */}
          <mask id={mask} maskUnits="userSpaceOnUse" x={0} y={0} width={SIZE} height={SIZE}>
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke="white"
              strokeWidth={STROKE + 4}
              pathLength={1}
              className="sv-sweep"
            />
          </mask>
          <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} mask={`url(#${mask})`}>
            {arcs.map(({ slice, length, start }, i) => (
              <circle
                key={slice.label}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke={slice.color}
                strokeWidth={STROKE}
                // Browseren regner cirklens længde lidt kortere end 2πr. Uden
                // pathLength rammer skivernes kanter ikke stregerne præcist.
                pathLength={CIRCUMFERENCE}
                strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                strokeDashoffset={-start}
                opacity={hover === null || hover === i ? 1 : 0.55}
                className="transition-opacity duration-(--t-fast)"
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
              />
            ))}
            {/* Lige streger i kortets farve mellem skiverne. Et mellemrum i selve
                ringen bliver bredere udadtil og ser skævt ud. */}
            {visible.length > 1 &&
              arcs.map(({ slice, start }) => {
                const angle = (start / CIRCUMFERENCE) * 2 * Math.PI;
                const inner = RADIUS - STROKE / 2 - 1;
                const outer = RADIUS + STROKE / 2 + 1;
                return (
                  <line
                    key={slice.label}
                    x1={SIZE / 2 + inner * Math.cos(angle)}
                    y1={SIZE / 2 + inner * Math.sin(angle)}
                    x2={SIZE / 2 + outer * Math.cos(angle)}
                    y2={SIZE / 2 + outer * Math.sin(angle)}
                    stroke="var(--color-base-200)"
                    strokeWidth={GAP}
                    pointerEvents="none"
                  />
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
        {active && anchor !== null && (
          // daisyUI's tooltip, ligesom i søjlediagrammerne.
          <div
            className="tooltip tooltip-open pointer-events-none absolute size-0"
            style={{
              left: `${((SIZE / 2 + RADIUS * Math.cos(anchor)) / SIZE) * 100}%`,
              top: `${((SIZE / 2 + RADIUS * Math.sin(anchor)) / SIZE) * 100}%`,
            }}
            data-tip={`${active.slice.label}: ${percent(active.slice.value)} %`}
          />
        )}
      </div>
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
