import type { ReactNode } from 'react';

// S'et fra logoet: stregen og de to prikker. Farve, stregens tykkelse og
// udsnit (viewBox) afhænger af, hvor det står. children er til <defs>.
export function LogoS({
  className,
  viewBox = '12.5 10.5 65 79.5',
  stroke,
  fill = stroke,
  strokeWidth = 12.5,
  dotOpacity = 0.65,
  children,
}: {
  className: string;
  viewBox?: string;
  stroke: string;
  fill?: string;
  strokeWidth?: number;
  dotOpacity?: number;
  children?: ReactNode;
}) {
  return (
    <svg aria-hidden="true" className={className} viewBox={viewBox}>
      {children}
      <path
        d="M 72 25 C 66 17, 55 14, 45 15.5 C 32 17.5, 26 28, 31.5 37 C 37 46, 63 47.5, 69 58.5 C 75 69.5, 67 83.5, 51.5 84.5 C 42 85, 35 82, 30 77.5"
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <circle cx="21.6" cy="69.6" r="5.4" fill={fill} />
      <circle cx="14.8" cy="60.6" r="3.5" fill={fill} opacity={dotOpacity} />
    </svg>
  );
}

// Logoet tegnet til mørk baggrund: S'et som streg og "torvify" i koralgradient.
// className styrer størrelsen (skriftstørrelse og linjehøjde).
export function Wordmark({ className = 'text-[34px] leading-tight' }: { className?: string }) {
  return (
    <span className={`${className} font-display font-bold tracking-[-0.02em] whitespace-nowrap`}>
      <LogoS
        className="inline-block h-[0.72em] w-[0.589em] overflow-visible align-[-0.015em]"
        stroke="url(#sv-wordmark-s)"
        fill="#FFB3AC"
      >
        <defs>
          <linearGradient id="sv-wordmark-s" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFD0CB" />
            <stop offset="1" stopColor="#FFB3AC" />
          </linearGradient>
        </defs>
      </LogoS>
      <span className="bg-gradient-to-r from-[#FFC9C3] via-[#FF8A80] to-[#FF665E] bg-clip-text text-transparent">
        torvify
      </span>
    </span>
  );
}
