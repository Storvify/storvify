// Logoet tegnet til mørk baggrund: S'et som streg og "torvify" i koralgradient.
// className styrer størrelsen (skriftstørrelse og linjehøjde).
export function Wordmark({ className = 'text-[34px] leading-tight' }: { className?: string }) {
  return (
    <span className={`${className} font-display font-bold tracking-[-0.02em] whitespace-nowrap`}>
      <svg
        aria-hidden="true"
        className="inline-block h-[0.72em] w-[0.589em] overflow-visible align-[-0.015em]"
        viewBox="12.5 10.5 65 79.5"
      >
        <defs>
          <linearGradient id="sv-wordmark-s" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFD0CB" />
            <stop offset="1" stopColor="#FFB3AC" />
          </linearGradient>
        </defs>
        <path
          d="M 72 25 C 66 17, 55 14, 45 15.5 C 32 17.5, 26 28, 31.5 37 C 37 46, 63 47.5, 69 58.5 C 75 69.5, 67 83.5, 51.5 84.5 C 42 85, 35 82, 30 77.5"
          fill="none"
          stroke="url(#sv-wordmark-s)"
          strokeWidth="12.5"
          strokeLinecap="round"
        />
        <circle cx="21.6" cy="69.6" r="5.4" fill="#FFB3AC" />
        <circle cx="14.8" cy="60.6" r="3.5" fill="#FFB3AC" opacity="0.65" />
      </svg>
      <span className="bg-gradient-to-r from-[#FFC9C3] via-[#FF8A80] to-[#FF665E] bg-clip-text text-transparent">
        torvify
      </span>
    </span>
  );
}
