import { appMessages, LocaleSchema, type AppTextKey } from '@storvify/shared';
import { AmbientVideo } from '@/components/ambient-video';
import { BookCover } from '@/components/book-cover';
import { ExamplePlayer } from '@/components/example-player';
import { GiftPreview } from '@/components/gift-preview';
import { HowSteps } from '@/components/how-steps';
import { MicIcon } from '@/components/icons';
import { PhonePlayer } from '@/components/phone-player';
import { QuestionCard } from '@/components/question-card';
import { SiteFooterBar } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { StickyCta } from '@/components/sticky-cta';
import { Trust } from '@/components/trust';
import { VoiceWave } from '@/components/voice-wave';
import { WaveEdge } from '@/components/wave-edge';
import { appLinks, siteUrls } from '@/lib/app-url';
import { content, giftSlug, siteUrl } from '@/lib/content';
import { landingExample } from '@/lib/example';
import { container, h2 } from '@/lib/layout';
import type { Metadata } from 'next';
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

// De spørgsmål, appen selv foreslår (memories.idea.1-12), i den rækkefølge
// gæsten ser dem. De brede ("Hvem er du?") er udeladt; de virker kun i appen.
const questionKeys = [9, 6, 11, 7, 10, 4, 8, 5, 12].map(
  (n) => `memories.idea.${n}` as AppTextKey,
);

// Titel og beskrivelse kommer fra layoutet.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = LocaleSchema.parse((await params).locale);
  return { alternates: { canonical: siteUrl[locale], languages: siteUrl } };
}

// Appen kender ikke landingens domæne, så sproget sendes med i linket.
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const locale = LocaleSchema.parse((await params).locale);
  const t = content[locale];
  const otherLocale = locale === 'da' ? 'en' : 'da';
  const site = await siteUrls();
  const signupHref = (await appLinks(locale)).signup;
  const giftPageHref = `${site[locale]}/${giftSlug[locale]}`;
  const example = await landingExample(locale);

  return (
    <div className="overflow-x-clip text-lg leading-relaxed">
      <SiteHeader locale={locale} page="home" />

      {/* Toppen: løftet, bogen og stemmen, der bliver til den. */}
      <header id="top" className="relative overflow-hidden pb-8 sm:pb-12">
        <div
          className={`${container} relative z-1 grid items-center gap-x-[clamp(40px,6vw,96px)] pt-10 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_auto]`}
        >
          <div className="flex flex-col gap-7">
            <h1 className="font-display text-[clamp(42px,5vw,76px)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
              {t.hero.heading[0]} <span className="lg:block">{t.hero.heading[1]}</span>
            </h1>
            <p className="sv-muted max-w-[52ch] text-lg sm:text-xl">{t.hero.lead}</p>
            <div id="hero-actions" className="mt-1 flex flex-col gap-3 sm:flex-row">
              <a href={signupHref} className="btn btn-primary btn-lg h-14 px-8 font-bold">
                {t.hero.cta}
              </a>
              <a
                href={giftPageHref}
                className="btn btn-lg h-14 border-0 bg-base-300 px-7 font-medium shadow-none hover:bg-base-300/70"
              >
                {t.gift.buyGift}
              </a>
            </div>
            <p className="sv-muted -mt-3 text-base max-sm:text-center">{t.hero.price}</p>
          </div>
          <div aria-hidden="true" className="relative mr-[clamp(24px,4vw,64px)] max-lg:hidden">
            <BookCover
              title={t.hero.bookTitle}
              className="rotate-[4deg] text-[clamp(15px,1.2vw,17px)]"
            />
            <span className="absolute bottom-5 -left-8 flex size-[76px] items-center justify-center rounded-full bg-accent text-accent-content">
              <MicIcon className="size-8" />
            </span>
          </div>
        </div>
        <VoiceWave className="mt-4 h-[100px] sm:h-[150px] lg:h-[190px]" />
      </header>

      <main>
        {/* 1. Lydbogen. På mobil er klippet højt og opløses i bordeaux, før
            teksten begynder; fra sm ligger teksten oven på klippet. Fra xl står
            teksten til venstre og afspilleren til højre i klippets udtoning. */}
        <section id="listen" className={`${container} pb-20 sm:pb-32`}>
          <div className="relative overflow-hidden rounded-[28px] bg-primary text-primary-content sm:rounded-[36px] xl:grid xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] xl:items-center">
            <div className="relative xl:contents">
              <div className="relative xl:col-span-2">
                <AmbientVideo
                  className="aspect-[4/5] w-full object-cover object-[58%_50%] sm:aspect-[4/3] sm:object-center lg:aspect-[16/9]"
                  src="/videos/landing.mp4"
                  poster="/videos/landing-poster.jpg"
                  playLabel={t.video.play}
                  pauseLabel={t.video.pause}
                />
                <div
                  aria-hidden="true"
                  className="sv-fade pointer-events-none absolute inset-x-0 -bottom-px h-48 [--sv-fade-from:transparent] [--sv-fade-to:var(--color-primary)] sm:h-[70%]"
                />
              </div>
              <div className="relative -mt-10 grid gap-x-16 gap-y-4 px-[clamp(24px,4.5vw,64px)] pb-[clamp(28px,4.5vw,64px)] sm:absolute sm:inset-x-0 sm:bottom-0 sm:mt-0 xl:relative xl:col-start-1 xl:-mt-48 xl:pr-16">
                <h2 className={h2}>{t.video.heading}</h2>
                <p className="text-pretty">{t.video.lead}</p>
              </div>
            </div>
            {/* Først når lydeksemplet ligger i Storage. */}
            {example && (
              <div className="relative -mt-px bg-primary px-[clamp(16px,4.5vw,64px)] pb-[clamp(28px,4.5vw,64px)] xl:col-start-2 xl:-mt-48 xl:bg-transparent xl:pl-0">
                <ExamplePlayer
                  t={t.example.player}
                  example={example}
                  src={example.audioUrl}
                />
              </div>
            )}
          </div>
        </section>

        {/* 2. Sådan virker det */}
        <section id="how" className="bg-base-200">
          <div className={`${container} flex flex-col gap-14 py-20 sm:gap-20 sm:py-32`}>
            <div className="grid gap-x-16 gap-y-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
              <h2 className={h2}>{t.howPage.heading}</h2>
              <p className="sv-muted text-balance">{t.how.lead}</p>
            </div>
            <HowSteps {...t.how} bookTitle={t.hero.bookTitle} />
          </div>
        </section>

        {/* 3. Et spørgsmål med hjem */}
        <section
          id="question"
          className={`${container} flex flex-col gap-10 pt-20 pb-16 sm:gap-14 sm:pt-32 sm:pb-24`}
        >
          <div className="grid gap-x-16 gap-y-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
            <h2 className={h2}>{t.question.heading}</h2>
            <p className="sv-muted text-balance">{t.question.lead}</p>
          </div>
          <QuestionCard t={t.question} questions={questionKeys.map((k) => appMessages[locale][k])} />
        </section>

        {/* 4. Gave og pris */}
        <section id="gift" className="bg-base-200">
          <div id="price" className={`${container} py-20 sm:py-32`}>
            <GiftPreview
              t={t.gift}
              card={t.giftPage.card}
              intro={
                <div className="flex flex-col gap-5">
                  <h2 className={h2}>{t.gift.heading}</h2>
                  <p className="sv-muted text-pretty">{t.gift.lead}</p>
                </div>
              }
            >
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-8">
                <a href={giftPageHref} className="btn btn-secondary btn-lg h-14 px-8 font-bold">
                  {t.gift.buyGift}
                </a>
                <p className="flex items-baseline gap-2">
                  <span className="sv-muted">{t.gift.from}</span>
                  <span className="font-display text-[44px] leading-none font-bold tracking-[-0.03em]">
                    {t.gift.price}
                  </span>
                </p>
              </div>
            </GiftPreview>
          </div>
        </section>

        {/* 5. Appen: telefonen rejser sig fra sektionens bund. */}
        <section id="app" className="overflow-hidden">
          <div
            className={`${container} grid items-center gap-x-16 gap-y-12 pt-20 sm:pt-28 lg:grid-cols-2`}
          >
            <div className="flex flex-col gap-6 lg:pb-28">
              <h2 className={h2}>{t.app.heading}</h2>
              <p className="sv-muted max-w-[52ch]">{t.app.lead}</p>
              <div className="flex flex-wrap gap-3">
                <StoreBadges className="h-12 sm:h-14" alt={t.app} />
              </div>
            </div>
            {/* daisyUI's telefon med lydbogsafspilleren åben, som i appen. */}
            <div className="flex h-[480px] justify-center sm:h-[560px]">
              <div
                role="img"
                aria-label={t.app.phoneLabel}
                className="mockup-phone w-[300px] flex-none origin-top self-start rounded-[40px] border-[#d8c4a6] [corner-shape:round] lg:scale-110"
              >
                <div className="mockup-phone-camera" />
                <div className="mockup-phone-display rounded-[30px] bg-[#45062A] [corner-shape:round]">
                  <PhonePlayer t={t.app.player} bookTitle={t.hero.bookTitle} />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Tryghed */}
        <Trust t={t.trust} />

        {/* 7. Spørgsmål */}
        <section
          id="faq"
          className={`${container} grid gap-x-16 gap-y-10 py-20 sm:py-32 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}
        >
          <h2 className={h2}>{t.faq.heading}</h2>
          <div className="flex min-w-0 flex-col border-b border-base-300">
            <details open className="collapse collapse-arrow rounded-none border-t border-base-300">
              <summary className="collapse-title px-0 py-6 text-[22px] font-bold">{t.faq.writeQ}</summary>
              <p className="collapse-content sv-muted px-0">{t.faq.writeA}</p>
            </details>
            <details className="collapse collapse-arrow rounded-none border-t border-base-300">
              <summary className="collapse-title px-0 py-6 text-[22px] font-bold">{t.faq.giftQ}</summary>
              <ol className="collapse-content sv-muted flex list-decimal flex-col gap-1.5 pr-0 pl-6">
                {t.faq.giftSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </details>
            <details className="collapse collapse-arrow rounded-none border-t border-base-300">
              <summary className="collapse-title px-0 py-6 text-[22px] font-bold">{t.faq.appQ}</summary>
              <p className="collapse-content sv-muted px-0">{t.faq.appA}</p>
            </details>
          </div>
        </section>
      </main>

      <footer className="relative bg-primary text-primary-content">
        <WaveEdge position="top" />
        <div
          className={`${container} flex flex-col items-center gap-8 pt-36 pb-16 text-center sm:pt-60 sm:pb-24`}
        >
          <h2 className="max-w-[18ch] font-display text-[clamp(34px,4.2vw,60px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance">
            {t.footer.heading}
          </h2>
          <a href={signupHref} className="btn btn-secondary btn-lg h-14 px-8 font-bold">
            {t.hero.cta}
          </a>
        </div>
        <SiteFooterBar
          locale={locale}
          otherLocaleHref={site[otherLocale]}
          className="border-t border-primary-content/15"
        />
      </footer>

      <StickyCta href={signupHref} label={t.hero.cta} />
    </div>
  );
}
