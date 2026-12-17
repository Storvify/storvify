// Designsystemets tokens ("Storvify - Designsystem", project/tokens.json).
// Mobilen bygger sine temaer herfra. apps/app har de samme værdier i
// index.css, fordi Tailwind 4-CSS ikke kan importere TypeScript; ret begge.

const shared = {
  secondary: '#ff665e',
  secondaryContent: '#45062a',
  accent: '#18d8b6',
  accentContent: '#45062a',
} as const;

export const tokens = {
  colors: {
    light: {
      base100: '#fcf6ea',
      base200: '#f5ecdc',
      base300: '#e9dcc6',
      baseContent: '#45062a',
      primary: '#45062a',
      primaryContent: '#fcf6ea',
      ...shared,
      neutral: '#431521',
      neutralContent: '#fcf6ea',
      error: '#c2362f',
      errorContent: '#fcf6ea',
      overlay: 'rgba(31, 26, 20, 0.15)',
      fieldBorder: '#e9dcc6',
    },
    dark: {
      base100: '#1c0a12',
      base200: '#28101b',
      base300: '#3d1828',
      baseContent: '#fcf6ea',
      primary: '#fcf6ea',
      primaryContent: '#45062a',
      ...shared,
      neutral: '#fcf6ea',
      neutralContent: '#45062a',
      error: '#ef5a52',
      errorContent: '#1c0a12',
      overlay: 'rgba(8, 3, 5, 0.6)',
      fieldBorder: '#8c6b78',
    },
    // Høj kontrast (indstillinger, Visning). Kanterne bruger base300.
    contrast: {
      base100: '#ffffff',
      base200: '#f5ecdc',
      base300: '#8a6d5a',
      baseContent: '#2b0219',
      primary: '#2b0219',
      primaryContent: '#ffffff',
      ...shared,
      secondaryContent: '#2b0219',
      accentContent: '#2b0219',
      neutral: '#2b0219',
      neutralContent: '#ffffff',
      error: '#a3241e',
      errorContent: '#ffffff',
      overlay: 'rgba(31, 26, 20, 0.15)',
      fieldBorder: '#8a6d5a',
    },
    contrastDark: {
      base100: '#0f0509',
      base200: '#1c0a12',
      base300: '#b89aa6',
      baseContent: '#ffffff',
      primary: '#fcf6ea',
      primaryContent: '#2b0219',
      ...shared,
      secondaryContent: '#2b0219',
      accentContent: '#2b0219',
      neutral: '#ffffff',
      neutralContent: '#2b0219',
      error: '#ff7b73',
      errorContent: '#0f0509',
      overlay: 'rgba(8, 3, 5, 0.6)',
      fieldBorder: '#b89aa6',
    },
  },
  // px
  radius: { selector: 16, field: 32, input: 12, box: 24, swatch: 18 },
  space: { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32, 12: 48, 18: 72, 24: 96 },
  // px; lineHeight som faktor, letterSpacing i em
  text: {
    h1: { fontSize: 56, lineHeight: 1.1, fontWeight: 700, letterSpacing: -0.02 },
    h2: { fontSize: 32, lineHeight: 1.2, fontWeight: 400, letterSpacing: -0.01 },
    h3: { fontSize: 28, lineHeight: 1.25, fontWeight: 500, letterSpacing: -0.01 },
    lead: { fontSize: 20, lineHeight: 1.6, fontWeight: 400, letterSpacing: 0 },
    body: { fontSize: 18, lineHeight: 1.6, fontWeight: 400, letterSpacing: 0 },
    bodySm: { fontSize: 15, lineHeight: 1.55, fontWeight: 400, letterSpacing: 0 },
    label: { fontSize: 13, lineHeight: 1.4, fontWeight: 500, letterSpacing: 0.12 },
  },
  /** Dæmpet tekst er tekstfarven med denne opacitet (sv-muted), aldrig lavere. */
  mutedOpacity: 0.72,
} as const;

export type ColorRole = keyof typeof tokens.colors.light;
