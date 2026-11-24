import type { ReactNode } from 'react';

// Designsystemets SectionCard: base-200 med en kant i base-300, ingen skygge.
export function Card({
  title,
  children,
  className = '',
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-box border border-base-300 bg-base-200 p-5 sm:p-7 ${className}`}>
      {title && <h2 className="mb-4 text-lg font-bold">{title}</h2>}
      {children}
    </section>
  );
}
