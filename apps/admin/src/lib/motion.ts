// Varighed (sekunder), easing og fjedre til motion. CSS har de samme tal som
// variabler i index.css. Komponenter bruger dem her, aldrig løse tal.
export const duration = { press: 0.09, fast: 0.16, base: 0.24, slow: 0.42 } as const;

export const ease = {
  out: [0.22, 1, 0.36, 1],
} as const;

export const spring = {
  // Den aktive pille og andet, der flytter sig ved et tryk.
  snappy: { type: 'spring', stiffness: 520, damping: 34 },
  // Ringe og bjælker, der fyldes.
  fluid: { type: 'spring', stiffness: 180, damping: 24 },
  // Et opslag, der lander efter et træk.
  drag: { type: 'spring', stiffness: 420, damping: 36 },
} as const;

/** Forskydningen mellem kort, der toner ind. */
export const stagger = 0.035;
