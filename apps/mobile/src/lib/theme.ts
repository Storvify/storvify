import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeSchema, tokens, type ColorRole, type TextSize, type Theme } from '@storvify/shared';
import { vars } from 'nativewind';
import { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

type Scheme = 'light' | 'dark';
type Palette = keyof typeof tokens.colors;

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

/** Klassernes variabler for et sæt farver, fx en palet med primary byttet ud. */
export function varsFor(colors: Record<ColorRole, string>) {
  return vars(
    Object.fromEntries(
      (Object.keys(cssName) as ColorRole[]).map((role) => [
        cssName[role],
        role === 'overlay' ? colors[role] : channels(colors[role]),
      ]),
    ),
  );
}

export const themeVars = Object.fromEntries(
  (Object.keys(tokens.colors) as Palette[]).map((palette) => [palette, varsFor(tokens.colors[palette])]),
) as Record<Palette, ReturnType<typeof vars>>;

// Det sidst valgte tema gemmes på enheden, så opstarten kan vises i det, før
// profilen er hentet. Det ryddes ved log ud, så login følger telefonen.
const SAVED_THEME = 'storvify.theme';
let savedTheme: Theme | null = null;
const savedThemeLoaded = AsyncStorage.getItem(SAVED_THEME)
  .then((value) => {
    const parsed = ThemeSchema.safeParse(value);
    savedTheme = parsed.success ? parsed.data : null;
  })
  .catch(() => undefined);

/** Venter på det gemte tema. Roden viser opstarten først derefter. */
export function useSavedThemeLoaded() {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    void savedThemeLoaded.then(() => setLoaded(true));
  }, []);
  return loaded;
}

/** Gemmer profilens tema på enheden, eller rydder det (null) ved log ud. */
export function saveTheme(theme: Theme | null) {
  savedTheme = theme;
  void (theme ? AsyncStorage.setItem(SAVED_THEME, theme) : AsyncStorage.removeItem(SAVED_THEME)).catch(() => undefined);
}

/** Profilens visning (indstillinger). Uden den bruges det gemte tema, og ellers følger temaet telefonen. */
export type Display = { theme: Theme; highContrast: boolean; textSize: TextSize };

const DisplayContext = createContext<Display | null>(null);
export const DisplayProvider = DisplayContext.Provider;

// Kun teksten vokser, ikke luft og bredder, som --sv-text-scale på web.
const textScale: Record<TextSize, number> = { normal: 1, large: 1.125, xlarge: 1.25 };

/** Det aktive tema. Farverne bruges, hvor en klasse ikke kan (ikoner, StatusBar). */
export function useTheme() {
  const display = useContext(DisplayContext);
  const phone: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const theme = display?.theme ?? savedTheme ?? 'system';
  const scheme: Scheme = theme === 'system' ? phone : theme;
  const highContrast = display?.highContrast ?? false;
  const palette: Palette = highContrast ? (scheme === 'dark' ? 'contrastDark' : 'contrast') : scheme;
  return { scheme, palette, highContrast, textScale: textScale[display?.textSize ?? 'normal'], colors: tokens.colors[palette] };
}
