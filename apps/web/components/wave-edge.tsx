// Overgangen mellem en bordeaux flade og sidens creme baggrund: tre bølgelag i
// mellemtoner i stedet for en fade. "bottom" sidder i bunden af en bordeaux
// flade (hero), "top" i toppen af en (footer). Fladen skal være relative.
// Den rykkes 1 px ud over kanten, så der ikke anes en streg ved brøkdele af en pixel.
const darkMix = { fill: 'color-mix(in oklab, var(--color-primary), var(--color-secondary) 30%)' };
const lightMix = {
  fill: 'color-mix(in oklab, var(--color-secondary), var(--color-base-100) 55%)',
};

export function WaveEdge({ position }: { position: 'top' | 'bottom' }) {
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 block h-20 w-full sm:h-36 ${position === 'top' ? '-top-px' : '-bottom-px'}`}
      viewBox="0 0 1440 180"
      preserveAspectRatio="none"
    >
      {position === 'bottom' ? (
        <>
          <path d="M0 70 C 360 10, 900 130, 1440 40 L1440 180 L0 180 Z" style={darkMix} />
          <path d="M0 110 C 420 50, 960 160, 1440 80 L1440 180 L0 180 Z" style={lightMix} />
          <path
            d="M0 140 C 360 100, 900 190, 1440 120 L1440 180 L0 180 Z"
            className="fill-base-100"
          />
        </>
      ) : (
        <>
          <path d="M0 0 L1440 0 L1440 110 C 1080 170, 540 50, 0 120 Z" style={darkMix} />
          <path d="M0 0 L1440 0 L1440 70 C 1020 130, 480 20, 0 80 Z" style={lightMix} />
          <path d="M0 0 L1440 0 L1440 40 C 1080 90, 540 -10, 0 50 Z" className="fill-base-100" />
        </>
      )}
    </svg>
  );
}
