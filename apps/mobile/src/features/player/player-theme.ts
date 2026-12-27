import { useMemo } from 'react';
import { useTheme, varsFor } from '../../lib/theme';

/**
 * Afspilleren og købsbjælken (sv-book og sv-bar på web): bordeaux i lys, og i
 * mørk den mørke temas egen flade (base-200) i stedet for creme. Sæt vars på
 * den yderste View, så klasserne indeni følger med, og brug colors til ikoner.
 * edge er en tynd kant i mørk, så fladen ikke flyder sammen med kortene bag.
 */
export function usePlayerTheme() {
  const { scheme, colors } = useTheme();
  return useMemo(() => {
    const dark = scheme === 'dark';
    const own = dark ? { ...colors, primary: colors.base200, primaryContent: colors.baseContent } : colors;
    return { vars: varsFor(own), colors: own, edge: dark ? 'border border-primary-content/10' : '' };
  }, [scheme, colors]);
}
