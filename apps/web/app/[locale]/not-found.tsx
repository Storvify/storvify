import type { Metadata } from 'next';
import Image from 'next/image';
import { headers } from 'next/headers';
import { SiteFooterBar } from '@/components/site-footer';
import { WaveEdge } from '@/components/wave-edge';
import { siteUrls } from '@/lib/app-url';
import { content, giftSlug } from '@/lib/content';
import { localeFromHost } from '@/lib/host-locale';
import { LOGO } from '@/lib/brand';

// 404 for alt under [locale]. En not-found får ingen params, så sproget læses
// af domænet som i middleware.ts. Opbygningen følger forsiden: hvid top med
// logo og stemmebølger, bordeaux bund.

const container = 'mx-auto max-w-[1248px] px-[clamp(16px,6vw,96px)]';

async function locale() {
  return localeFromHost((await headers()).get('host') ?? '');
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: content[await locale()].notFound.title, robots: { index: false } };
}

export default async function NotFound() {
  const l = await locale();
  const t = content[l];
  const site = await siteUrls();
  const otherLocale = l === 'da' ? 'en' : 'da';

  return (
    <div className="flex min-h-dvh flex-col overflow-hidden text-lg leading-relaxed">
      <main className="relative flex flex-1 flex-col bg-white pb-16 sm:pb-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 -right-40 size-[640px] rounded-full bg-[radial-gradient(circle,rgba(255,102,94,0.16),transparent_65%)]"
        />
        <div className={`${container} relative w-full py-6`}>
          <a href={site[l]} aria-label={t.home} className="inline-flex">
            <Image
              src={LOGO}
              width={711}
              height={212}
              alt=""
              priority
              className="h-9 w-auto sm:h-10"
            />
          </a>
        </div>

        <div
          className={`${container} relative flex w-full flex-1 flex-col items-center justify-center gap-6 py-12 text-center`}
        >
          <span className="sv-eyebrow text-secondary">{t.notFound.eyebrow}</span>
          <h1 className="font-display text-[clamp(36px,5.2vw,68px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance">
            {t.notFound.heading}
          </h1>
          <p className="sv-muted max-w-xl text-lg sm:text-xl">{t.notFound.lead}</p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <a href={site[l]} className="btn btn-primary btn-lg h-14 px-8 font-bold">
              {t.notFound.home}
            </a>
            <a
              href={`${site[l]}/${giftSlug[l]}`}
              className="btn btn-ghost btn-lg h-14 border-base-content/25 px-7 font-medium hover:border-base-content hover:bg-base-content/5"
            >
              {t.notFound.gift}
            </a>
          </div>
        </div>

        {/* Stemmebølgerne fra forsiden, her flade og rolige. */}
        <svg
          aria-hidden="true"
          className="sv-wave relative block h-[70px] w-[calc(100%+120px)] sm:h-[110px]"
          viewBox="0 0 1560 200"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M0 100 C 120 100, 160 60, 220 60 C 300 60, 300 140, 380 140 C 470 140, 460 30, 560 30 C 660 30, 650 170, 760 170 C 860 170, 850 50, 950 50 C 1040 50, 1040 130, 1120 130 C 1200 130, 1210 85, 1290 85 C 1380 85, 1420 100, 1560 100"
            stroke="var(--color-primary)"
            strokeWidth="2.5"
            opacity="0.25"
            className="sv-voice"
          />
          <path
            d="M0 110 C 140 110, 180 80, 240 80 C 320 80, 330 130, 400 130 C 480 130, 490 60, 580 60 C 670 60, 670 150, 770 150 C 870 150, 860 75, 960 75 C 1050 75, 1050 120, 1130 120 C 1210 120, 1230 105, 1300 105 C 1390 105, 1440 110, 1560 110"
            stroke="var(--color-secondary)"
            strokeWidth="2.5"
            opacity="0.7"
            className="sv-voice sv-voice-2"
          />
        </svg>
        <div
          aria-hidden="true"
          className="sv-fade pointer-events-none absolute inset-x-0 bottom-0 h-16 [--sv-fade-from:#fff] sm:h-24"
        />
      </main>

      <footer className="relative bg-primary pt-24 text-primary-content sm:pt-36">
        <WaveEdge position="top" />
        <SiteFooterBar locale={l} otherLocaleHref={site[otherLocale]} />
      </footer>
    </div>
  );
}
