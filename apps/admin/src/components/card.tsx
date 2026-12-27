import type { ReactNode } from 'react';

// Flad flade med en tynd kant og ingen skygge. Titlen står roligt til venstre,
// så tallet eller diagrammet er det, man ser. meta er periode eller mængde.
export function Card({
  title,
  meta,
  children,
  className = '',
}: {
  title?: string;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-box border border-line bg-base-200 p-5 sm:p-7 ${className}`}>
      {title && (
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-bold">{title}</h2>
          {meta && <span className="sv-muted shrink-0 text-[13px] tabular-nums">{meta}</span>}
        </div>
      )}
      {children}
    </section>
  );
}
