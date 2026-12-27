import type { Locale } from '@storvify/shared';
import type { ReactNode } from 'react';
import { WaveEdge } from '@/components/wave-edge';
import { Wordmark } from '@/components/wordmark';
import { siteUrls } from '@/lib/app-url';
import { content } from '@/lib/content';
import { container } from '@/lib/layout';

/** Toppen på dokumentsiderne: privatliv, vilkår, slet konto og kontakt. children er overskriften. */
export async function DocumentHeader({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const t = content[locale];
  const site = await siteUrls();

  return (
    <header className="relative overflow-hidden bg-primary pb-28 text-primary-content sm:pb-48">
      <div className={`${container} flex flex-wrap items-center justify-between gap-4 py-6`}>
        <a href={site[locale]} aria-label={t.home}>
          <Wordmark />
        </a>
        <a href={site[locale]} className="link-hover text-base font-medium">
          {t.legal.back}
        </a>
      </div>
      {children}
      <WaveEdge position="bottom" />
    </header>
  );
}
