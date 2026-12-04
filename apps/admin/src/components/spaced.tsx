import { Children, type ReactNode } from 'react';

// Dele af en linje ("Ordre 1042" og "3. dec.") skilles med luft, aldrig med en
// prik (besluttet 4. dec. 2026, docs/STYLEGUIDE.md). Hver del holdes samlet og
// brydes hel til næste linje. Tomme dele (false, null) springes over. Kunde-
// appen har sin egen magen til i apps/app, da apps ikke deler komponenter.
export function Spaced({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex flex-wrap gap-x-3 ${className}`}>
      {Children.toArray(children).map((part, i) => (
        <span key={i}>{part}</span>
      ))}
    </span>
  );
}
