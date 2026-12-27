const { tokens } = require('@storvify/shared');

const rgb = (name) => `rgb(var(${name}) / <alpha-value>)`;
const px = (n) => `${n}px`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    // Tablet: samme grænse som useTablet i src/lib/tablet.ts, så også en iPad mini (744) tæller med.
    screens: { md: '700px' },
    extend: {
      // Samme rollenavne som daisyUI i apps/app. Værdierne sættes pr. tema i src/lib/theme.ts.
      colors: {
        'base-100': rgb('--color-base-100'),
        'base-200': rgb('--color-base-200'),
        'base-300': rgb('--color-base-300'),
        'base-content': rgb('--color-base-content'),
        primary: rgb('--color-primary'),
        'primary-content': rgb('--color-primary-content'),
        secondary: rgb('--color-secondary'),
        'secondary-content': rgb('--color-secondary-content'),
        accent: rgb('--color-accent'),
        'accent-content': rgb('--color-accent-content'),
        neutral: rgb('--color-neutral'),
        'neutral-content': rgb('--color-neutral-content'),
        error: rgb('--color-error'),
        'error-content': rgb('--color-error-content'),
        field: rgb('--color-field'),
        overlay: 'var(--color-overlay)',
      },
      borderRadius: Object.fromEntries(Object.entries(tokens.radius).map(([k, v]) => [k, px(v)])),
      // Android kender ikke fontWeight med egne fonte, så hver vægt er sin egen familie.
      fontFamily: {
        sans: ['DMSans_400Regular'],
        'sans-medium': ['DMSans_500Medium'],
        'sans-bold': ['DMSans_700Bold'],
        display: ['Nunito_700Bold'],
      },
    },
  },
  plugins: [],
};
