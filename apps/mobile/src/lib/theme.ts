import { tokens, type ColorRole } from '@storvify/shared';
import { vars } from 'nativewind';
import { useColorScheme } from 'react-native';

type Scheme = 'light' | 'dark';

// Tailwind-klassernes CSS-variabler. Farverne gemmes som "r g b", så
// opacitet virker (bg-primary/80). overlay har sin egen alfa og bruges hel.
const cssName: Record<ColorRole, string> = {
  base100: '--color-base-100',
  base200: '--color-base-200',
  base300: '--color-base-300',
  baseContent: '--color-base-content',
  primary: '--color-primary',
  primaryContent: '--color-primary-content',
  secondary: '--color-secondary',
  secondaryContent: '--color-secondary-content',
  accent: '--color-accent',
  accentContent: '--color-accent-content',
  neutral: '--color-neutral',
  neutralContent: '--color-neutral-content',
  error: '--color-error',
  errorContent: '--color-error-content',
  overlay: '--color-overlay',
  fieldBorder: '--color-field',
};

function channels(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

function themeFor(scheme: Scheme) {
  const colors = tokens.colors[scheme];
  return vars(
    Object.fromEntries(
      (Object.keys(cssName) as ColorRole[]).map((role) => [
        cssName[role],
        role === 'overlay' ? colors[role] : channels(colors[role]),
      ]),
    ),
  );
}

export const themeVars: Record<Scheme, ReturnType<typeof vars>> = {
  light: themeFor('light'),
  dark: themeFor('dark'),
};

/** Temaet følger telefonen. Farverne bruges, hvor en klasse ikke kan (ikoner, StatusBar). */
export function useTheme() {
  const scheme: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, colors: tokens.colors[scheme] };
}
