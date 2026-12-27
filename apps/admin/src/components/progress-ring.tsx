import { motion, useReducedMotion } from 'motion/react';
import { type ReactNode } from 'react';
import { spring } from '../lib/motion';

const SIZE = 132;
const STROKE = 12;
const RADIUS = (SIZE - STROKE) / 2;

/** Dagens ring: hvor meget der er klaret. Den fyldes fra toppen og fjedrer videre, når andelen ændrer sig. */
export function ProgressRing({
  share,
  lit = false,
  label,
  children,
}: {
  share: number;
  // Lyser op én gang, når det hele er klaret.
  lit?: boolean;
  label: string;
  children: ReactNode;
}) {
  const still = useReducedMotion();
  return (
    <div className={`relative size-[8.25rem] shrink-0 ${lit ? 'sv-lit' : ''}`} role="img" aria-label={label}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-full -rotate-90">
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          stroke="currentColor"
          strokeOpacity={0.14}
        />
        {share > 0 && (
          <motion.circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth={STROKE}
            strokeLinecap="round"
            initial={still ? false : { pathLength: 0 }}
            animate={{ pathLength: share }}
            transition={still ? { duration: 0 } : spring.fluid}
          />
        )}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center" aria-hidden>
        {children}
      </div>
    </div>
  );
}
