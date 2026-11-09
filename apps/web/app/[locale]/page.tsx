import { LocaleSchema } from '@storvify/shared';
import { AccountLink } from '@/components/account-link';
import {
  BookIcon,
  GlobeIcon,
  HeartIcon,
  HomeIcon,
  LockIcon,
  MicIcon,
  PenIcon,
  PlayIcon,
  ShieldIcon,
} from '@/components/icons';
import { MobileNav } from '@/components/mobile-nav';
import { SiteFooterBar } from '@/components/site-footer';
import { Wordmark } from '@/components/wordmark';
import { appUrl } from '@/lib/app-url';
import { content, giftSlug, siteUrl } from '@/lib/content';
import Image from 'next/image';
import appStore from '../assets/app-store.webp';
import googlePlay from '../assets/google-play.png';

// Kun design indtil appen er i butikkerne: linkene peger ingen steder hen.
function StoreBadges({
  className,
  alt,
}: {
  className: string;
  alt: { appStore: string; googlePlay: string };
}) {
  return (
    <>
      <a href="#" className="inline-flex">
        <Image src={appStore} alt={alt.appStore} className={`${className} w-auto`} />
      </a>
      <a href="#" className="inline-flex">
        <Image src={googlePlay} alt={alt.googlePlay} className={`${className} w-auto`} />
      </a>
    </>
  );
}

const stepIcons = [MicIcon, BookIcon, HeartIcon];
const trustIcons = [ShieldIcon, MicIcon, PenIcon, LockIcon, GlobeIcon, HomeIcon];

// Fælles bredde og sidekant for alle sektioner.
const container = 'mx-auto max-w-[1248px] px-[clamp(16px,6vw,96px)]';
const h2 =
  'text-[clamp(32px,4vw,44px)] leading-[1.15] font-bold tracking-[-0.02em] max-sm:text-balance';
const ghostOnDark =
  'btn btn-ghost btn-lg border-primary-content/40 font-medium text-primary-content hover:border-primary-content hover:bg-primary-content/10';

// Appen kender ikke landingens domæne, så sproget sendes med i linket.
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const locale = LocaleSchema.parse((await params).locale);
  const t = content[locale];
  const otherLocale = locale === 'da' ? 'en' : 'da';
  const app = await appUrl();
  const signupHref = `${app}/signup?lang=${locale}`;
  const giftPageHref = `${siteUrl[locale]}/${giftSlug[locale]}`;
  const navLinks = [
    { href: '#how', label: t.nav.how },
    { href: '#listen', label: t.nav.listen },
    { href: giftPageHref, label: t.nav.gift },
    { href: '#price', label: t.nav.price },
  ];

  return (
    <div className="overflow-hidden text-lg leading-relaxed">
      <header className="relative overflow-hidden bg-primary pb-24 text-primary-content sm:pb-48">
        <div
          className={`${container} relative flex flex-wrap items-center justify-between gap-4 py-6`}
        >
          <a href="#top" aria-label={t.home}>
            <Wordmark />
          </a>
          <nav
            aria-label={t.nav.label}
            className="flex flex-wrap items-center gap-x-7 gap-y-2 text-base font-medium"
          >
            {navLinks.map((link) => (
              <a key={link.href} href={link.href} className="link-hover max-md:hidden">
                {link.label}
              </a>
            ))}
            <AccountLink
              loginHref={`${app}/login?lang=${locale}`}
              appHref={`${app}/?lang=${locale}`}
              loginLabel={t.login}
              appLabel={t.toApp}
            />
            <MobileNav
              links={navLinks}
              openLabel={t.nav.open}
              closeLabel={t.nav.close}
              className={container}
            />
          </nav>
        </div>

        <div id="top" className={`${container} flex flex-col gap-6 pt-12 pb-10 sm:gap-7 sm:pt-22`}>
          <span className="sv-eyebrow text-accent">{t.hero.eyebrow}</span>
          {/* På mobil flyder overskriften frit med balancerede linjer. Fra sm står de to led på hver sin linje. */}
          <h1 className="font-display text-[clamp(36px,5.6vw,80px)] leading-[1.06] font-bold tracking-[-0.03em] max-sm:text-balance">
            <span className="sm:block">{t.hero.headingStart}</span>{' '}
            <span className="sm:block">
              {t.hero.headingEnd} <span className="sv-grad-text">{t.hero.headingHighlight}</span>
            </span>
          </h1>
          <p className="sv-muted max-w-2xl text-lg sm:text-xl">{t.hero.lead}</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <a href={signupHref} className="btn btn-secondary btn-lg h-14 px-8 font-bold">
              {t.hero.cta}
            </a>
            <a href="#listen" className={`${ghostOnDark} h-14 px-7`}>
              <PlayIcon className="size-[18px] text-accent" />
              {t.hero.listen}
            </a>
          </div>
          <a
            href={giftPageHref}
            className="sv-muted link self-center text-center text-base sm:self-start sm:text-left"
          >
            {t.hero.giftLink}
          </a>
        </div>

        <svg
          aria-hidden="true"
          className="sv-wave block h-[110px] w-[calc(100%+120px)] sm:h-[180px]"
          viewBox="0 0 1560 200"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M0 100 C 120 100, 160 60, 220 60 C 300 60, 300 140, 380 140 C 470 140, 460 30, 560 30 C 660 30, 650 170, 760 170 C 860 170, 850 50, 950 50 C 1040 50, 1040 130, 1120 130 C 1200 130, 1210 85, 1290 85 C 1380 85, 1420 100, 1560 100"
            stroke="#FFD0CB"
            strokeWidth="2.5"
            opacity="0.5"
            className="sv-voice"
          />
          <path
            d="M0 110 C 140 110, 180 80, 240 80 C 320 80, 330 130, 400 130 C 480 130, 490 60, 580 60 C 670 60, 670 150, 770 150 C 870 150, 860 75, 960 75 C 1050 75, 1050 120, 1130 120 C 1210 120, 1230 105, 1300 105 C 1390 105, 1440 110, 1560 110"
            stroke="var(--color-secondary)"
            strokeWidth="2.5"
            opacity="0.7"
            className="sv-voice sv-voice-2"
          />
          <path
            d="M0 104 C 160 104, 200 92, 260 92 C 340 92, 350 118, 420 118 C 500 118, 510 82, 600 82 C 690 82, 690 128, 790 128 C 890 128, 880 90, 980 90 C 1070 90, 1070 112, 1150 112 C 1230 112, 1250 104, 1320 104 C 1410 104, 1460 104, 1560 104"
            stroke="var(--color-accent)"
            strokeWidth="2"
            opacity="0.6"
            className="sv-voice sv-voice-3"
          />
        </svg>
        <div
          aria-hidden="true"
          className="sv-fade pointer-events-none absolute inset-x-0 bottom-0 h-24 sm:h-48"
        />
      </header>

      <main>
        {/* 1. Sådan virker det */}
        <section
          id="how"
          className={`${container} flex flex-col gap-8 pt-16 pb-12 sm:gap-10 sm:pt-24 sm:pb-18`}
        >
          <div className="flex max-w-2xl flex-col gap-3">
            <span className="sv-eyebrow sv-muted">{t.how.eyebrow}</span>
            <h2 className={h2}>{t.how.heading}</h2>
            <p className="sv-muted">{t.how.lead}</p>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-6">
            {t.how.steps.map((step, i) => {
              const StepIcon = stepIcons[i]!;
              return (
                <div key={step.title} className="card border border-base-300 bg-base-200">
                  <div className="card-body gap-3.5 p-6 text-lg sm:p-8">
                    <div className="flex items-center gap-4 sm:flex-col sm:items-start sm:gap-3.5">
                      <span
                        className={`flex size-12 flex-none items-center justify-center rounded-full bg-primary sm:size-14 ${i === 0 ? 'text-accent' : 'text-primary-content'}`}
                      >
                        <StepIcon className="size-6 sm:size-[26px]" />
                      </span>
                      <h3 className="text-[22px] font-bold sm:text-[26px]">{step.title}</h3>
                    </div>
                    <p className="sv-muted">{step.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Video */}
        {/* Videoen er stemning, teksten bærer budskabet. På mobil er klippet højt og opløses i lilla, før teksten begynder under det. Fra sm ligger teksten oven på klippet med en fade bag sig. */}
        <section id="video" className={`${container} pt-4 pb-12 sm:pt-6 sm:pb-18`}>
          <div className="relative overflow-hidden rounded-box bg-primary text-primary-content">
            <div className="relative">
              <video
                aria-hidden="true"
                className="aspect-[3/4] w-full object-cover object-[58%_50%] sm:aspect-[4/3] sm:object-center lg:aspect-video"
                src="/videos/landing.mp4"
                poster="/videos/landing-poster.jpg"
                autoPlay
                muted
                loop
                playsInline
              />
              <div
                aria-hidden="true"
                className="sv-fade pointer-events-none absolute inset-x-0 bottom-0 h-48 [--sv-fade-from:transparent] [--sv-fade-to:var(--color-primary)] sm:hidden"
              />
            </div>
            <div className="relative -mt-12 flex flex-col gap-3 px-[clamp(24px,5vw,56px)] pb-[clamp(24px,5vw,56px)] sm:absolute sm:inset-x-0 sm:bottom-0 sm:mt-0 sm:bg-linear-to-t sm:from-primary sm:via-primary/80 sm:via-45% sm:to-transparent sm:pt-40">
              <span className="sv-eyebrow text-accent">{t.video.eyebrow}</span>
              <h2 className={`${h2} sm:whitespace-nowrap`}>{t.video.heading}</h2>
              <p className="sv-muted max-w-xl">{t.video.lead}</p>
            </div>
          </div>
        </section>

        {/* 3. Gave og pris */}
        <section id="gift" className="border-y border-base-300 bg-base-200">
          <div
            id="price"
            className={`${container} flex flex-wrap items-center gap-8 py-16 sm:gap-12 sm:py-22`}
          >
            <div className="flex flex-[1_1_420px] flex-col gap-4">
              <span className="sv-eyebrow sv-muted">{t.gift.eyebrow}</span>
              <h2 className={h2}>{t.gift.heading}</h2>
              <p className="sv-muted">{t.gift.lead}</p>
            </div>
            <div className="card flex-[1_1_340px] border border-base-300 bg-base-100">
              <div className="card-body gap-5 p-6 text-lg sm:p-8">
                <span className="sv-eyebrow badge badge-secondary">{t.gift.badge}</span>
                <p className="flex flex-wrap items-baseline gap-2.5">
                  <span className="sv-muted text-xl">{t.gift.from}</span>
                  <span className="text-[56px] leading-none font-bold tracking-[-0.02em]">
                    {t.gift.price}
                  </span>
                </p>
                <p className="sv-muted">{t.gift.priceNote}</p>
                <div className="card-actions flex-col items-stretch gap-3 sm:flex-row sm:items-start">
                  <a href={giftPageHref} className="btn btn-secondary btn-lg font-bold">
                    {t.gift.buyGift}
                  </a>
                  <a href={signupHref} className="btn btn-primary btn-lg font-bold">
                    {t.hero.cta}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Stemme og lydeksempel */}
        <section id="listen" className={`${container} pt-4 pb-12 sm:pt-6 sm:pb-18`}>
          <div className="flex flex-wrap items-center gap-8 rounded-box bg-primary p-[clamp(24px,5vw,64px)] text-primary-content sm:gap-12">
            <div className="flex flex-[1_1_360px] flex-col gap-4">
              <span className="sv-eyebrow text-accent">{t.listen.eyebrow}</span>
              <h2 className={h2}>{t.listen.heading}</h2>
              <p className="sv-muted">{t.listen.lead}</p>
              <p className="sv-muted text-[15px]">{t.listen.consent}</p>
            </div>
            {/* Afspilleren er kun tegnet: der er endnu intet lydeksempel. */}
            <div className="flex flex-[1_1_380px] flex-col gap-5 rounded-box bg-primary-content/5 p-5 ring-1 ring-primary-content/15 ring-inset sm:p-7">
              <div className="flex items-center gap-4">
                <span
                  aria-hidden="true"
                  className="flex size-16 flex-none items-center justify-center rounded-full bg-accent text-accent-content"
                >
                  <PlayIcon className="size-7" />
                </span>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-bold">{t.listen.chapter}</span>
                  <span className="sv-muted text-[15px]">{t.listen.narrator}</span>
                </div>
              </div>
              <svg
                aria-hidden="true"
                viewBox="0 0 320 48"
                className="h-12 w-full"
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth="2.5"
                strokeLinecap="round"
              >
                <path d="M4 24v0M14 18v12M24 10v28M34 16v16M44 6v36M54 14v20M64 20v8M74 12v24M84 4v40M94 16v16M104 22v4M114 12v24M124 8v32M134 18v12M144 14v20M154 22v4M164 10v28M174 16v16M184 6v36M194 18v12" />
                <path
                  d="M204 14v20M214 20v8M224 10v28M234 16v16M244 22v4M254 12v24M264 18v12M274 8v32M284 20v8M294 14v20M304 22v4M314 24v0"
                  stroke="currentColor"
                  opacity="0.35"
                />
              </svg>
              <div className="sv-muted flex justify-between text-sm">
                <span>{t.listen.elapsed}</span>
                <span>{t.listen.length}</span>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Appen */}
        <section
          id="app"
          className={`${container} flex flex-wrap items-center gap-10 pt-16 pb-12 sm:gap-16 sm:pt-24 sm:pb-18`}
        >
          <div className="flex flex-[1_1_400px] flex-col gap-5">
            <span className="sv-eyebrow sv-muted">{t.app.eyebrow}</span>
            <h2 className={h2}>{t.app.heading}</h2>
            <p className="sv-muted">{t.app.lead}</p>
            <div className="flex flex-wrap gap-3">
              <StoreBadges className="h-11 sm:h-14" alt={t.app} />
            </div>
          </div>
          <div className="relative flex flex-[1_1_320px] justify-center">
            <span
              aria-hidden="true"
              className="absolute top-1/2 left-1/2 size-[min(460px,90vw)] -translate-1/2 rounded-full bg-base-200"
            />
            {/* daisyUI's telefon: sandfarvet ramme, sort kant og bordeaux skærm. */}
            <div
              role="img"
              aria-label={t.app.phoneLabel}
              className="mockup-phone relative w-[300px] border-[#d8c4a6] shadow-[0_40px_60px_-30px_rgba(69,6,42,0.45)]"
            >
              <div className="mockup-phone-camera" />
              <div className="mockup-phone-display flex flex-col justify-between bg-linear-to-b from-primary to-neutral px-6 pt-16 pb-10 text-primary-content">
                <div className="flex flex-col gap-2.5">
                  <span className="sv-eyebrow sv-muted">{t.app.phoneChapter}</span>
                  <span className="text-2xl leading-snug font-bold">{t.app.phoneQuestion}</span>
                </div>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 252 80"
                  className="h-20 w-full"
                  fill="none"
                  strokeLinecap="round"
                >
                  <path
                    d="M0 40 C 30 40, 40 18, 62 18 C 86 18, 88 62, 112 62 C 136 62, 140 26, 164 26 C 188 26, 190 54, 212 54 C 230 54, 236 40, 252 40"
                    stroke="var(--color-accent)"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M0 44 C 34 44, 46 30, 66 30 C 88 30, 92 56, 116 56 C 140 56, 144 34, 168 34 C 190 34, 194 48, 216 48 C 234 48, 240 44, 252 44"
                    stroke="#FFD0CB"
                    strokeWidth="2"
                    opacity="0.5"
                  />
                </svg>
                <div className="flex flex-col items-center gap-3">
                  <span className="flex size-[76px] items-center justify-center rounded-full bg-accent text-accent-content">
                    <MicIcon className="size-8" />
                  </span>
                  <span className="sv-muted text-[15px]">{t.app.phoneStatus}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Tryghed */}
        <section id="trust" className={`${container} flex flex-col gap-8 py-12 sm:gap-10 sm:py-18`}>
          <div className="flex max-w-2xl flex-col gap-3">
            <span className="sv-eyebrow sv-muted">{t.trust.eyebrow}</span>
            <h2 className={h2}>{t.trust.heading}</h2>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-6">
            {t.trust.items.map((item, i) => {
              const TrustIcon = trustIcons[i]!;
              return (
                <div key={item.title} className="flex items-start gap-4">
                  <TrustIcon className="size-7 flex-none" />
                  <div className="flex flex-col gap-1">
                    <h3 className="text-xl font-bold">{item.title}</h3>
                    <p className="sv-muted">{item.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 7. Spørgsmål */}
        <section
          id="faq"
          className={`${container} flex flex-wrap gap-8 pt-4 pb-16 sm:gap-12 sm:pt-6 sm:pb-24`}
        >
          <div className="flex flex-[1_1_280px] flex-col gap-3">
            <span className="sv-eyebrow sv-muted">{t.faq.eyebrow}</span>
            <h2 className={h2}>{t.faq.heading}</h2>
          </div>
          <div className="flex min-w-0 flex-[999_1_520px] flex-col border-b border-base-300">
            <details open className="collapse collapse-arrow rounded-none border-t border-base-300">
              <summary className="collapse-title px-0 text-xl font-bold">{t.faq.writeQ}</summary>
              <p className="collapse-content sv-muted px-0">{t.faq.writeA}</p>
            </details>
            <details className="collapse collapse-arrow rounded-none border-t border-base-300">
              <summary className="collapse-title px-0 text-xl font-bold">{t.faq.giftQ}</summary>
              <ol className="collapse-content sv-muted flex list-decimal flex-col gap-1.5 pr-0 pl-6">
                {t.faq.giftSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </details>
            <details className="collapse collapse-arrow rounded-none border-t border-base-300">
              <summary className="collapse-title px-0 text-xl font-bold">{t.faq.appQ}</summary>
              <p className="collapse-content sv-muted px-0">{t.faq.appA}</p>
            </details>
          </div>
        </section>
      </main>

      <footer className="relative bg-primary text-primary-content">
        <div
          aria-hidden="true"
          className="sv-fade pointer-events-none absolute inset-x-0 top-0 h-28 [--sv-fade-dir:to_top] sm:h-48"
        />
        <div
          className={`${container} flex flex-col items-center gap-6 pt-36 pb-12 text-center sm:pt-60 sm:pb-16`}
        >
          <h2 className="max-w-[18ch] text-[clamp(32px,4.5vw,52px)] leading-[1.15] font-bold tracking-[-0.02em]">
            {t.footer.heading}
          </h2>
          <a href={signupHref} className="btn btn-secondary btn-lg h-14 px-8 font-bold">
            {t.hero.cta}
          </a>
        </div>
        <SiteFooterBar
          locale={locale}
          otherLocaleHref={siteUrl[otherLocale]}
          className="border-t border-primary-content/15"
        />
      </footer>
    </div>
  );
}
