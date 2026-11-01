import type { ReactNode } from 'react';

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-5 ring-1 ring-stone-900/5 dark:bg-stone-900 dark:ring-white/10">
      {title && (
        <h2 className="mb-4 text-sm font-medium text-stone-600 dark:text-stone-300">{title}</h2>
      )}
      {children}
    </section>
  );
}
