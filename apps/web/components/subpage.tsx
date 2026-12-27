import type { Locale } from '@storvify/shared';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ClockIcon, MicIcon, PenIcon, PhoneIcon } from '@/components/icons';
import { SiteFooterBar } from '@/components/site-footer';
import { WaveEdge } from '@/components/wave-edge';
import { appLinks, siteUrls } from '@/lib/app-url';
import { content, pageSlug, siteUrl, type Subpage } from '@/lib/content';
import { container, h2 } from '@/lib/layout';

// Det fælles for undersiderne (Sådan virker det, Hør et eksempel, Priser):
// bordeaux-toppen fra gavesiden, afslutningen med bølgen og metadata.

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
  heading,
  lead,
  actions,
  children,
}: {
  heading: string;
  lead: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="relative overflow-hidden bg-primary pb-28 text-primary-content sm:pb-52">
      <div
        className={`${container} grid items-center gap-14 pt-10 sm:pt-16 lg:gap-16 ${children ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]' : ''}`}
      >
        <div className="flex flex-col gap-6">
          <h1 className="font-display text-[clamp(40px,5.2vw,76px)] leading-[1.03] font-bold tracking-[-0.03em] text-balance">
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
  const signupHref = (await appLinks(locale)).signup;
  return (
    <footer className="relative bg-primary text-primary-content">
      <WaveEdge position="top" />
      <div
        className={`${container} flex flex-col items-center gap-8 pt-36 pb-16 text-center sm:pt-60 sm:pb-24`}
      >
        <h2 className="max-w-[18ch] font-display text-[clamp(34px,4.2vw,60px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance">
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

const easyIcons = [MicIcon, PhoneIcon, ClockIcon, PenIcon];

/** "Kan du tale i telefon": de fire grunde til, at alle kan være med. */
export function EasySection({
  heading,
  lead,
  items,
}: {
  heading: string;
  lead?: string;
  items: readonly { title: string; body: string }[];
}) {
  return (
    <section
      className={`${container} grid gap-x-16 gap-y-10 pt-12 pb-20 sm:pt-18 sm:pb-32 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}
    >
      <div className="flex flex-col gap-3">
        <h2 className={h2}>{heading}</h2>
        {lead && <p className="sv-muted text-xl">{lead}</p>}
      </div>
      <ul className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
        {items.map((item, i) => {
          const Icon = easyIcons[i] ?? MicIcon;
          return (
            <li key={item.title} className="flex items-start gap-4">
              <Icon className="size-7 flex-none" />
              <div className="flex flex-col gap-1">
                <h3 className="text-xl font-bold">{item.title}</h3>
                <p className="sv-muted">{item.body}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Spørgsmål og svar som på forsiden og gavesiden. Det første er åbent. */
export function Faq({
  heading,
  items,
}: {
  heading: string;
  items: readonly { q: string; a: string }[];
}) {
  return (
    <section
      className={`${container} grid gap-x-16 gap-y-10 py-20 sm:py-32 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}
    >
      <div className="flex flex-col gap-3">
        <h2 className={h2}>{heading}</h2>
      </div>
      <div className="flex min-w-0 flex-col border-b border-base-300">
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
