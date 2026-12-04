import type { Theme } from '@storvify/shared';
import { useSyncExternalStore } from 'react';

// Valget spejles på enheden, så index.html kan sætte temaet, før appen og
// profilen er hentet, og siden ikke blinker creme. Samme nøgle som scriptet
// i index.html.
const STORAGE_KEY = 'storvify.theme';

const darkQuery = '(prefers-color-scheme: dark)';

export function storedTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'system' || saved === 'dark') return saved;
  } catch {
    // Lageret kan være spærret (privat vindue); så gælder standarden.
  }
  // Lys er standard, til brugeren selv vælger andet.
  return 'light';
}

export function storeTheme(theme: Theme) {
  try {
    if (theme === 'light') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Intet gemt; index.html viser lys, til profilen er hentet.
  }
}

/** Sætter data-theme på <html> ud fra valget og høj kontrast. */
export function applyTheme(theme: Theme, highContrast: boolean) {
  const dark = theme === 'dark' || (theme === 'system' && matchMedia(darkQuery).matches);
  const name = `storvify${highContrast ? '-contrast' : ''}${dark ? '-dark' : ''}`;
  const root = document.documentElement;
  if (name === 'storvify') delete root.dataset.theme;
  else root.dataset.theme = name;
  // Browserens værktøjslinje følger fladen.
  const base = getComputedStyle(root).getPropertyValue('--color-base-100').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', base);
}

/** Kalder onChange, når systemets lyse/mørke indstilling skifter. */
export function onSystemThemeChange(onChange: () => void) {
  const query = matchMedia(darkQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** Om enheden er sat til mørk visning, uanset hvad brugeren har valgt i appen. */
export function useSystemDark() {
  return useSyncExternalStore(onSystemThemeChange, () => matchMedia(darkQuery).matches);
}

// Om siden står i et mørkt tema lige nu. Følger data-theme på <html>, så
// komponenter, der ikke kan bruge CSS (fx Stripes felter), skifter med.
function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}
const isDark = () => document.documentElement.dataset.theme?.endsWith('-dark') ?? false;

export function useDarkTheme() {
  return useSyncExternalStore(subscribeTheme, isDark);
}
