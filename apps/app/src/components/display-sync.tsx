import { useProfile } from '@storvify/api-client';
import type { TextSize } from '@storvify/shared';
import { useEffect } from 'react';

// Appen bruger mange faste pixelstørrelser, så tekststørrelsen zoomer hele
// siden som browserens egen zoom. Så vokser tekst, knapper og luft sammen.
const zoom: Record<TextSize, string> = { normal: '', large: '1.125', xlarge: '1.25' };

// Profilens visning gælder hele appen, mens brugeren er logget ind. Høj kontrast
// er et eget tema i index.css.
export function DisplaySync({ userId }: { userId: string }) {
  const { data: profile } = useProfile(userId);
  const textSize = profile?.textSize ?? 'normal';
  const highContrast = profile?.highContrast ?? false;

  useEffect(() => {
    const root = document.documentElement;
    root.style.zoom = zoom[textSize];
    if (highContrast) root.dataset.theme = 'storvify-contrast';
    return () => {
      root.style.zoom = '';
      delete root.dataset.theme;
    };
  }, [textSize, highContrast]);

  return null;
}
