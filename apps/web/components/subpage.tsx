import type { Locale } from '@storvify/shared';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SiteFooterBar } from '@/components/site-footer';
import { WaveEdge } from '@/components/wave-edge';
import { appUrl, siteUrls } from '@/lib/app-url';
import { content, pageSlug, siteUrl, type Subpage } from '@/lib/content';

// Det fælles for undersiderne (Sådan virker det, Hør et eksempel, Priser):
// bordeaux-toppen fra gavesiden, afslutningen med bølgen og metadata.

export const container = 'mx-auto max-w-[1248px] px-[clamp(16px,6vw,96px)]';
export const h2 =
  'text-[clamp(32px,4vw,44px)] leading-[1.15] font-bold tracking-[-0.02em] max-sm:text-balance';

export function subpageMetadata(
  locale: Locale,
  page: Subpage,
  t: { title: string; description: string },
): Metadata {
  const url = (l: Locale) => `${siteUrl[l]}/${pageSlug[page][l]}`;
  return {
    title: t.title,
    description: t.description,
    openGraph: {
      title: t.title,
      description: t.description,
      url: url(locale),
      siteName: 'Storvify',
    },
    alternates: { canonical: url(locale), languages: { da: url('da'), en: url('en') } },
  };
}

/** Bordeaux-toppen med bølgen forneden. children står til højre for teksten fra lg. */
export function SubpageHero({
  eyebrow,
  heading,
  lead,
  actions,
  children,
}: {
  eyebrow: string;
  heading: string;
  lead: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="relative overflow-hidden bg-primary pb-24 text-primary-content sm:pb-40">
      <div
        className={`${container} grid items-center gap-14 pt-10 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:gap-16`}
      >
        <div className="flex flex-col gap-6">
          <span className="sv-eyebrow text-accent">{eyebrow}</span>
          <h1 className="font-display text-[clamp(36px,4.1vw,58px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance">
            {heading}
          </h1>
          <p className="sv-muted max-w-2xl text-lg sm:text-xl">{lead}</p>
          {actions}
        </div>
        {children}
      </div>
      <WaveEdge position="bottom" />
    </header>
  );
}

/** Afslutningen: overskrift og knap på bordeaux, og sidefodens bundlinje. */
export async function SubpageFinale({
  locale,
  page,
  heading,
  secondary,
}: {
  locale: Locale;
  page: Subpage;
  heading: string;
  secondary?: { href: string; label: string };
}) {
  const t = content[locale];
  const otherLocale = locale === 'da' ? 'en' : 'da';
  const site = await siteUrls();
  const signupHref = `${await appUrl()}/signup?lang=${locale}`;
  return (
    <footer className="relative bg-primary text-primary-content">
      <WaveEdge position="top" />
      <div
        className={`${container} flex flex-col items-center gap-6 pt-36 pb-12 text-center sm:pt-60 sm:pb-16`}
      >
        <h2 className="max-w-[18ch] text-[clamp(32px,4.5vw,52px)] leading-[1.15] font-bold tracking-[-0.02em]">
          {heading}
        </h2>
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-7">
          <a href={signupHref} className="btn btn-secondary btn-lg h-14 px-8 font-bold">
            {t.hero.cta}
          </a>
          {secondary && (
            <a href={secondary.href} className="sv-muted link text-base">
              {secondary.label}
            </a>
          )}
        </div>
      </div>
      <SiteFooterBar
        locale={locale}
        otherLocaleHref={`${site[otherLocale]}/${pageSlug[page][otherLocale]}`}
        className="border-t border-primary-content/15"
      />
    </footer>
  );
}

/** Spørgsmål og svar som på forsiden og gavesiden. Det første er åbent. */
export function Faq({
  eyebrow,
  heading,
  items,
}: {
  eyebrow: string;
  heading: string;
  items: readonly { q: string; a: string }[];
}) {
  return (
    <section
      className={`${container} flex flex-wrap gap-8 pt-12 pb-16 sm:gap-12 sm:pt-18 sm:pb-24`}
    >
      <div className="flex flex-[1_1_280px] flex-col gap-3">
        <span className="sv-eyebrow sv-muted">{eyebrow}</span>
        <h2 className={h2}>{heading}</h2>
      </div>
      <div className="flex min-w-0 flex-[999_1_520px] flex-col border-b border-base-300">
        {items.map((item, i) => (
          <details
            key={item.q}
            open={i === 0}
            className="collapse collapse-arrow rounded-none border-t border-base-300"
          >
            <summary className="collapse-title pr-10 pl-0 text-xl font-bold">{item.q}</summary>
            <div className="collapse-content px-0">
              <p className="sv-muted">{item.a}</p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
