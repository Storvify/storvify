import { useEffect } from 'react';

// Siden bag en åben dialog eller et sidepanel må ikke kunne scrolles.
export function useScrollLock() {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
    };
  }, []);
}
