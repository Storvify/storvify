import { useState, type CSSProperties } from 'react';

/**
 * Et tal, der ruller én linje, når det ændrer sig: op, når det vokser. Første
 * gang står det bare, så siden ikke tæller op ved indlæsning.
 */
export function Roll({ value, children }: { value: number; children: string }) {
  const [last, setLast] = useState({ value, direction: 0 });
  if (last.value !== value) setLast({ value, direction: value > last.value ? 1 : -1 });
  return (
    <span
      key={children}
      className={last.direction ? 'sv-roll' : undefined}
      style={{ '--roll': last.direction } as CSSProperties}
    >
      {children}
    </span>
  );
}
