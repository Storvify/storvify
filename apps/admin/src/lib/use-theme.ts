import { useState } from 'react';

export type Theme = 'light' | 'dark';

// Samme nøgle som scriptet i index.html, der sætter temaet ved indlæsning.
const STORAGE_KEY = 'storvify-admin-theme';

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  );

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Valget gælder så kun indtil siden genindlæses.
    }
  }

  return { theme, toggleTheme };
}
