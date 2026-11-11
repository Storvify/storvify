import type { ReactNode } from 'react';

// Statusfarver er ikke besluttet i designsystemet, så fejlen bruger
// sekundærfarven som kant og står lige over knappen, den hører til.
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-[var(--radius-input)] border border-secondary bg-base-100 px-4 py-3"
    >
      {children}
    </p>
  );
}
