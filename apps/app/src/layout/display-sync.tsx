import { useProfile } from '@storvify/api-client';
import type { TextSize } from '@storvify/shared';
import { useEffect } from 'react';

// Tekststørrelsen gør kun teksten større (se --sv-text-scale i index.css), som
// telefonens egen indstilling. Zoom af hele siden ødelagde layoutet på mobil.
const scale: Record<TextSize, string> = { normal: '', large: '1.125', xlarge: '1.25' };

// Profilens visning gælder hele appen, mens brugeren er logget ind. Høj kontrast
// er et eget tema i index.css.
export function DisplaySync({ userId }: { userId: string }) {
  const { data: profile } = useProfile(userId);
  const textSize = profile?.textSize ?? 'normal';
  const highContrast = profile?.highContrast ?? false;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--sv-text-scale', scale[textSize]);
    if (highContrast) root.dataset.theme = 'storvify-contrast';
    return () => {
      root.style.removeProperty('--sv-text-scale');
      delete root.dataset.theme;
    };
  }, [textSize, highContrast]);

  return null;
}
