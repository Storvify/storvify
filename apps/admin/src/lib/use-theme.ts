import { useState } from 'react';
import { flushSync } from 'react-dom';

type Theme = 'light' | 'dark';

// Samme nøgle som scriptet i index.html, der sætter temaet ved indlæsning.
const STORAGE_KEY = 'storvify-admin-theme';

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  );

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    const apply = () => {
      document.documentElement.dataset.theme = next;
      flushSync(() => setThemeState(next));
    };
    // Hele siden toner samlet over, i stedet for at hver flade skifter for sig.
    if (document.startViewTransition) document.startViewTransition(apply);
    else apply();
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Valget gælder så kun indtil siden genindlæses.
    }
  }

  return { theme, toggleTheme };
}
