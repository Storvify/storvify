import { useInView } from 'motion/react';
import { useRef, type CSSProperties } from 'react';

/**
 * En vandret bjælke, der fyldes fra venstre, første gang den kan ses, og glider,
 * når andelen ændrer sig. Med label læses den op som et mål; ellers står tallet
 * ved siden af, og bjælken er kun til øjet.
 */
export function Meter({
  share,
  label,
  index = 0,
  className = 'h-2',
  fill = 'bg-(--chart-series)',
}: {
  // 0 til 1.
  share: number;
  label?: string;
  // Bjælkens plads i listen, så rækkerne fyldes lige efter hinanden.
  index?: number;
  className?: string;
  fill?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true });
  const percent = Math.min(Math.max(share, 0), 1) * 100;
  return (
    <div
      ref={ref}
      data-seen={seen}
      className={`overflow-hidden rounded-full bg-base-300 ${className}`}
      {...(label
        ? { role: 'progressbar', 'aria-label': label, 'aria-valuenow': Math.round(percent) }
        : { 'aria-hidden': true })}
    >
      <div
        className={`sv-meter h-full rounded-full ${percent > 0 ? 'min-w-2' : ''} ${fill}`}
        style={{ width: `${percent}%`, '--i': index } as CSSProperties}
      />
    </div>
  );
}
