'use client';

import { useEffect, useState, type ReactNode } from 'react';

// Toplinjen på forsiden. Den sidder fast i toppen, glider væk når man ruller
// ned, og kommer tilbage, så snart man ruller op. Øverst på siden og når noget
// i den har fokus (tastatur), er den altid fremme.
const HIDE_AFTER = 160; // px fra toppen, før den må gemme sig
const MIN_MOVE = 8; // px, så små ryk med fingeren ikke får den til at blinke

export function StickyBar({ className, children }: { className?: string; children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 8);
      if (Math.abs(y - last) < MIN_MOVE) return;
      setHidden(y > last && y > HIDE_AFTER);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      className={`sticky top-0 z-30 border-b transition-[translate,border-color,box-shadow] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] focus-within:translate-y-0 motion-reduce:transition-none ${
        hidden ? '-translate-y-full' : 'translate-y-0'
      } ${
        scrolled && !hidden
          ? 'border-base-300 shadow-[0_10px_30px_-18px_rgba(69,6,42,0.35)]'
          : 'border-transparent'
      } ${className ?? ''}`}
    >
      {children}
    </div>
  );
}
