import { useInView } from 'motion/react';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useWidth } from './use-width';

type Bar = { label: string; tooltipLabel: string; value: number };
// Den sidste søjle er den igangværende uge og har fremskridtsfarven.
type Props = { bars: Bar[]; format: (n: number) => string; ariaLabel: string; height?: number };

const PAD = { top: 12, bottom: 30 };
// Luft mellem y-aksens tal og søjlerne.
const GAP = 8;
const MAX_BAR = 32;
const RADIUS = 6;
// Mindste bredde pr. label på x-aksen, før der springes labels over.
const LABEL_SPACE = 28;

export function BarChart({ bars, format, ariaLabel, height = 220 }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const seen = useInView(ref, { once: true, amount: 0.3 });
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [labelW, setLabelW] = useState(0);

  const top = Math.max(...bars.map((b) => b.value));
  const step = niceStep(top);
  const max = Math.max(Math.ceil(top / step) * step, step);
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);
  const tickLabels = ticks.map(format).join('|');

  // Venstremargenen er lige så bred som det bredeste tal på y-aksen, så aksen
  // flugter med kortets titel. Måles før tegning, så der ikke er et hop.
  useLayoutEffect(() => {
    const measure = () => {
      const labels = svgRef.current?.querySelectorAll<SVGTextElement>('text[text-anchor="end"]');
      if (labels?.length) setLabelW(Math.ceil(Math.max(...[...labels].map((label) => label.getBBox().width))));
    };
    measure();
    // Skriften kan blive indlæst efter første måling og ændre tallenes bredde.
    void document.fonts.ready.then(measure);
  }, [width, tickLabels]);
  const left = labelW + GAP;
  const innerW = Math.max(width - left, 0);
  const innerH = height - PAD.top - PAD.bottom;
  const band = innerW / bars.length;
  const barW = Math.min(MAX_BAR, band - 2);
  // Labels med fast afstand, talt fra den nyeste søjle, så den altid har en.
  const labelEvery = Math.max(1, Math.ceil(LABEL_SPACE / band));
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const cx = (i: number) => left + band * i + band / 2;
  const active = hover === null ? null : bars[hover];

  return (
    <div ref={ref} data-seen={seen} className="relative" style={{ minHeight: height }}>
      {width > 0 && (
        <svg ref={svgRef} width={width} height={height} role="img" aria-label={ariaLabel} className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={left}
                x2={width}
                y1={y(tick)}
                y2={y(tick)}
                stroke={tick === 0 ? 'var(--chart-axis)' : 'var(--chart-grid)'}
              />
              <text
                x={labelW}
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
                x={left + band * i}
                y={PAD.top}
                width={band}
                height={innerH}
                fill="transparent"
              />
              <path
                d={columnPath(cx(i) - barW / 2, y(bar.value), barW, y(0) - y(bar.value))}
                fill={i === bars.length - 1 ? 'var(--chart-now)' : 'var(--chart-series)'}
                opacity={hover === null || hover === i ? 1 : 0.55}
                className="sv-column"
                style={{ '--i': i } as CSSProperties}
              />
              {(bars.length - 1 - i) % labelEvery === 0 && (
                <text
                  x={cx(i)}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-[var(--chart-muted)] text-[13px] tabular-nums"
                >
                  {bar.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      )}
      {active && hover !== null && (
        // daisyUI's tooltip, så den ligner tooltips i resten af Storvify.
        <div
          className="sv-glide tooltip tooltip-open pointer-events-none absolute top-0 left-0 size-0"
          style={{ transform: `translate(${cx(hover)}px, ${y(active.value)}px)` }}
          data-tip={`${active.tooltipLabel}: ${format(active.value)}`}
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

// Trin på y-aksen: 1, 2 eller 5 gange en tierpotens, så aksen får cirka fem
// streger. Mindst 1, fordi søjlerne altid er antal.
function niceStep(value: number) {
  const raw = Math.max(value / 5, 1);
  const power = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 5, 10].find((s) => s * power >= raw) ?? 10) * power;
}
