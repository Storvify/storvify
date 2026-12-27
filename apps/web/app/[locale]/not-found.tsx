import type { Metadata } from 'next';
import Image from 'next/image';
import { headers } from 'next/headers';
import { SiteFooterBar } from '@/components/site-footer';
import { VoiceWave } from '@/components/voice-wave';
import { WaveEdge } from '@/components/wave-edge';
import { siteUrls } from '@/lib/app-url';
import { content, giftSlug } from '@/lib/content';
import { localeFromHost } from '@/lib/host-locale';
import { container } from '@/lib/layout';
import { LOGO } from '@/lib/brand';

// 404 for alt under [locale]. En not-found får ingen params, så sproget læses
// af domænet som i middleware.ts. Opbygningen følger forsiden: logo,
// stemmebølger og bordeaux bund.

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
      <main className="relative flex flex-1 flex-col pb-16 sm:pb-24">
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
          <span className="sv-muted">{t.notFound.eyebrow}</span>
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
              className="btn btn-lg h-14 border-0 bg-base-300 px-7 font-medium shadow-none hover:bg-base-300/70"
            >
              {t.notFound.gift}
            </a>
          </div>
        </div>

        <VoiceWave className="h-[100px] sm:h-[150px]" />
      </main>

      <footer className="relative bg-primary pt-24 text-primary-content sm:pt-36">
        <WaveEdge position="top" />
        <SiteFooterBar locale={l} otherLocaleHref={site[otherLocale]} />
      </footer>
    </div>
  );
}
