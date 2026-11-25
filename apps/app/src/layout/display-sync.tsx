import { useProfile } from '@storvify/api-client';
import type { TextSize } from '@storvify/shared';
import { useEffect } from 'react';
import { applyTheme, onSystemThemeChange, storedTheme, storeTheme } from '../lib/theme';

// Tekststørrelsen gør kun teksten større (se --sv-text-scale i index.css), som
// telefonens egen indstilling. Zoom af hele siden ødelagde layoutet på mobil.
const scale: Record<TextSize, string> = { normal: '', large: '1.125', xlarge: '1.25' };

// Profilens visning gælder hele appen, mens brugeren er logget ind. Høj kontrast
// og mørk visning er egne temaer i index.css (lib/theme.ts).
export function DisplaySync({ userId }: { userId: string }) {
  const { data: profile } = useProfile(userId);
  const textSize = profile?.textSize ?? 'normal';
  const highContrast = profile?.highContrast ?? false;
  // Indtil profilen er hentet, gælder valget fra enheden (som index.html).
  const theme = profile?.theme ?? storedTheme();
  const loaded = profile !== undefined;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--sv-text-scale', scale[textSize]);
    return () => {
      root.style.removeProperty('--sv-text-scale');
    };
  }, [textSize]);

  // Ved logud bliver enhedens valg stående, men uden høj kontrast.
  useEffect(() => {
    if (loaded) storeTheme(theme);
    applyTheme(theme, highContrast);
    const stop = theme === 'system' ? onSystemThemeChange(() => applyTheme(theme, highContrast)) : undefined;
    return () => {
      stop?.();
      applyTheme(storedTheme(), false);
    };
  }, [loaded, theme, highContrast]);

  return null;
}
