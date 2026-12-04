import { Children, type ReactNode } from 'react';

// Dele af en linje ("12 kapitler" og "140 sider") skilles med luft, aldrig med
// en prik (besluttet 4. dec. 2026). Hver del holdes samlet og brydes hel til
// næste linje. Tomme dele (false, null) springes over.
export function Spaced({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex flex-wrap gap-x-3 ${className}`}>
      {Children.toArray(children).map((part, i) => (
        <span key={i}>{part}</span>
      ))}
    </span>
  );
}
