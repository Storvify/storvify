import { tokens } from '@storvify/shared';
import { themeVars, useTheme } from '../../lib/theme';

/**
 * Afspilleren er bordeaux i både lys og mørk (sv-book på web). Sæt vars på
 * dens yderste View, så klasserne indeni følger med, og brug colors til ikoner.
 */
export function usePlayerTheme() {
  const { highContrast } = useTheme();
  const palette = highContrast ? 'contrast' : 'light';
  return { vars: themeVars[palette], colors: tokens.colors[palette] };
}
