import type { Locale } from '@storvify/shared';
import type { Metadata } from 'next';
import { CheckIcon, ClockIcon, MicIcon, PenIcon, PhoneIcon } from '@/components/icons';
import { SiteFooterBar } from '@/components/site-footer';
import { WaveEdge } from '@/components/wave-edge';
import { Wordmark } from '@/components/wordmark';
import { appUrl, siteUrls } from '@/lib/app-url';
import { content, giftPrice, giftSlug, siteUrl } from '@/lib/content';
import logo from '../app/assets/logo.png';

// Gavesiden til den, der giver: storvify.dk/gave og storvify.com/gift.
// Tekst i [klammer] er forretningsregler, der ikke er afgjort endnu.

const container = 'mx-auto max-w-[1248px] px-[clamp(16px,6vw,96px)]';
const h2 =
  'text-[clamp(32px,4vw,44px)] leading-[1.15] font-bold tracking-[-0.02em] max-sm:text-balance';
const easyIcons = [MicIcon, PhoneIcon, ClockIcon, PenIcon];
// Kun til tegningen af gavebeviset. Rigtige koder er lange og tilfældige.
const sampleCode = 'K7Q2-9XMF-4T8P';

// Sidens offentlige adresse og delebilledet (opengraph-image i sidens mappe).
function giftPageUrl(locale: Locale): string {
  return `${siteUrl[locale]}/${giftSlug[locale]}`;
}
function giftImageUrl(locale: Locale): string {
  return `${siteUrl[locale]}/${locale}/${giftSlug[locale]}/opengraph-image`;
}

export function giftPageMetadata(locale: Locale): Metadata {
  const t = content[locale].giftPage;
  return {
    title: t.title,
    description: t.description,
    // og:type står i selve siden: Next kender ikke typen "product".
    openGraph: {
      title: t.productName,
      description: t.description,
      url: giftPageUrl(locale),
      siteName: 'Storvify',
    },
    twitter: { card: 'summary_large_image' },
    alternates: {
      canonical: giftPageUrl(locale),
      languages: {
        da: `${siteUrl.da}/${giftSlug.da}`,
        en: `${siteUrl.en}/${giftSlug.en}`,
      },
    },
  };
}

// Gavebeviset, som det ser ud i appen (apps/app, components/gifts/gift-card.tsx):
// forsiden "Aftenrød" med logoet, sloganet, til og fra, og koden nederst til
// højre. Alt skaleres med kortets bredde (cqw).
const GIFT_FRONT = 'linear-gradient(160deg, #45062A 0%, #45062A 40%, #A01C47 85%, #C4234F 110%)';

function GiftCard({ locale }: { locale: Locale }) {
  const card = content[locale].giftPage.card;
  return (
    <div
      role="img"
      aria-label={card.label}
      className="@container mx-auto w-full max-w-[400px] -rotate-3"
    >
      {/* daisyUI hover-3d som i appen: kortet vipper efter musen, roligere end
          standarden (4 grader og 1.02 i zoom). De otte tomme div'er er felterne,
          der fanger musens position. */}
      <div className="hover-3d w-full">
        <div
          // Den tynde lyse kant skiller kortet fra sidens bordeaux top.
          className="relative aspect-[16/10] w-full overflow-hidden rounded-[3.75cqw] text-[#FCF6EA] shadow-[0_40px_60px_-30px_rgba(0,0,0,0.6)] ring-1 ring-[#FCF6EA]/25 [transform:rotate3d(var(--transform),0,4deg)] [.hover-3d:hover>&]:scale-[1.02]"
          style={{ background: GIFT_FRONT }}
        >
          {/* Det store S fra logoet som vandmærke. */}
          <svg
            aria-hidden="true"
            className="absolute -top-[6.25cqw] -right-[23.4cqw] size-[72cqw] opacity-[0.08]"
            viewBox="-10 -5 110 110"
          >
            <path
              d="M 72 25 C 66 17, 55 14, 45 15.5 C 32 17.5, 26 28, 31.5 37 C 37 46, 63 47.5, 69 58.5 C 75 69.5, 67 83.5, 51.5 84.5 C 42 85, 35 82, 30 77.5"
              fill="none"
              stroke="#FFD0CB"
              strokeWidth="12.5"
              strokeLinecap="round"
            />
            <circle cx="21.6" cy="69.6" r="5.4" fill="#FFD0CB" />
            <circle cx="14.8" cy="60.6" r="3.5" fill="#FFD0CB" />
          </svg>
          <div className="relative flex h-full flex-col justify-between px-[6.9cqw] py-[6.25cqw]">
            <div className="flex items-center justify-between">
              {/* Logoet som maske, så det får den lyse gradient til mørk flade. */}
              <span
                className="inline-block aspect-[642/171] h-[1.1em] bg-linear-to-r from-[#FFD0CB] to-[#FF665E] text-[4.4cqw]"
                style={{
                  maskImage: `url(${logo.src})`,
                  maskSize: 'contain',
                  maskRepeat: 'no-repeat',
                  maskPosition: 'center',
                }}
              />
              <span className="text-[2cqw] font-medium tracking-[0.12em] text-[#FFD0CB] uppercase">
                {card.title}
              </span>
            </div>
            <div className="flex max-w-[74%] flex-col gap-[1.6cqw]">
              <span className="text-[2.8cqw] text-[#FFD0CB]">
                {card.to} {card.toName}
              </span>
              <p className="text-[6.9cqw] leading-[1.06] tracking-[-0.03em]">
                {card.slogan1}
                <br />
                <span className="bg-linear-to-r from-[#FFD0CB] via-[#FF8A80] via-60% to-[#FF665E] bg-clip-text font-medium text-transparent">
                  {card.slogan2}
                </span>
              </p>
            </div>
            <div className="flex items-end justify-between gap-[2.5cqw]">
              <span className="min-w-0 truncate text-[2.65cqw] opacity-80">
                {card.from} {card.fromName}
              </span>
              <span className="shrink-0 font-mono text-[2.65cqw] font-bold tracking-[0.1em]">
                {sampleCode}
              </span>
            </div>
          </div>
        </div>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} />
        ))}
      </div>
    </div>
  );
}

export async function GiftPage({ locale }: { locale: Locale }) {
  const t = content[locale];
  const g = t.giftPage;
  const otherLocale = locale === 'da' ? 'en' : 'da';
  const site = await siteUrls();
  const buyHref = `${await appUrl()}/gifts?lang=${locale}`;
  const buy = (
    <a href={buyHref} className="btn btn-secondary btn-lg h-14 px-8 font-bold max-sm:w-full">
      {g.buy}
    </a>
  );

  // Produktdata, så en delt adresse (fx på en ønskeliste) viser navn, billede
  // og pris. JSON-LD til søgemaskiner og Open Graph til dem, der læser det.
  const product = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: g.productName,
    description: g.description,
    image: giftImageUrl(locale),
    brand: { '@type': 'Brand', name: 'Storvify' },
    offers: {
      '@type': 'Offer',
      url: giftPageUrl(locale),
      price: giftPrice.amount.toFixed(2),
      priceCurrency: giftPrice.currency,
      availability: 'https://schema.org/InStock',
    },
  };

  return (
    <div className="overflow-hidden text-lg leading-relaxed">
      <meta property="og:type" content="product" />
      <meta property="product:price:amount" content={giftPrice.amount.toFixed(2)} />
      <meta property="product:price:currency" content={giftPrice.currency} />
      <meta property="product:availability" content="in stock" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(product).replace(/</g, '\\u003c') }}
      />
      <header className="relative overflow-hidden bg-primary pb-24 text-primary-content sm:pb-40">
        <div className={`${container} flex flex-wrap items-center justify-between gap-4 py-6`}>
          <a href={site[locale]} aria-label={t.home}>
            <Wordmark />
          </a>
          <a
            href={site[locale]}
            className="link-hover inline-flex min-h-11 items-center text-base font-medium"
          >
            {t.legal.back}
          </a>
        </div>

        <div
          className={`${container} grid items-center gap-14 pt-10 sm:pt-16 lg:grid-cols-[1fr_400px] lg:gap-16`}
        >
          <div className="flex flex-col gap-6">
            <span className="sv-eyebrow text-accent">{g.eyebrow}</span>
            <h1 className="font-display text-[clamp(36px,4.1vw,58px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance">
              {g.heading}
            </h1>
            <p className="sv-muted max-w-2xl text-lg sm:text-xl">{g.lead}</p>
            <p className="flex items-baseline gap-2.5">
              <span className="sv-muted text-xl">{t.gift.from}</span>
              <span className="text-[44px] leading-none font-bold tracking-[-0.02em]">
                {t.gift.price}
              </span>
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
              {buy}
              <a href="#how" className="sv-muted link self-center text-base sm:self-auto">
                {g.howLink}
              </a>
            </div>
          </div>
          <GiftCard locale={locale} />
        </div>

        <WaveEdge position="bottom" />
      </header>

      <main>
        <section
          id="how"
          className={`${container} flex flex-col gap-8 pt-16 pb-12 sm:gap-10 sm:pt-24 sm:pb-18`}
        >
          <div className="flex max-w-2xl flex-col gap-3">
            <span className="sv-eyebrow sv-muted">{g.how.eyebrow}</span>
            <h2 className={h2}>{g.how.heading}</h2>
          </div>
          <ol className="grid gap-6 lg:grid-cols-3">
            {g.how.steps.map((step, i) => (
              <li key={step.title} className="card border border-base-300 bg-base-200">
                <div className="card-body gap-3.5 p-6 text-lg sm:p-8">
                  <div className="flex items-center gap-4 sm:flex-col sm:items-start sm:gap-3.5">
                    <span
                      aria-hidden="true"
                      className="flex size-12 flex-none items-center justify-center rounded-full bg-primary font-display text-xl font-bold text-primary-content sm:size-14 sm:text-2xl"
                    >
                      {i + 1}
                    </span>
                    <h3 className="text-[22px] leading-tight font-bold sm:text-[26px]">
                      {step.title}
                    </h3>
                  </div>
                  <p className="sv-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={`${container} flex flex-wrap gap-8 py-12 sm:gap-12 sm:py-18`}>
          <div className="flex flex-[1_1_320px] flex-col gap-3">
            <span className="sv-eyebrow sv-muted">{g.easy.eyebrow}</span>
            <h2 className={h2}>{g.easy.heading}</h2>
            <p className="sv-muted text-xl">{g.easy.lead}</p>
          </div>
          <ul className="grid flex-[999_1_520px] grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-6">
            {g.easy.items.map((item, i) => {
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

        <section className="border-y border-base-300 bg-base-200">
          <div
            className={`${container} flex flex-wrap items-center gap-8 py-16 sm:gap-12 sm:py-22`}
          >
            <div className="flex flex-[1_1_420px] flex-col gap-5">
              <span className="sv-eyebrow sv-muted">{g.includes.eyebrow}</span>
              <h2 className={h2}>{g.includes.heading}</h2>
              <ul className="flex flex-col gap-3">
                {g.includes.items.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <CheckIcon className="mt-1 size-6 flex-none text-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card flex-[1_1_340px] border border-base-300 bg-base-100">
              <div className="card-body gap-5 p-6 text-lg sm:p-8">
                <span className="sv-eyebrow badge badge-soft badge-secondary">{t.gift.badge}</span>
                <p className="flex flex-wrap items-baseline gap-2.5">
                  <span className="sv-muted text-xl">{t.gift.from}</span>
                  <span className="text-[56px] leading-none font-bold tracking-[-0.02em]">
                    {t.gift.price}
                  </span>
                </p>
                <p className="sv-muted">{g.includes.priceNote}</p>
                <p className="sv-muted">{g.includes.delivery}</p>
                <div className="card-actions">{buy}</div>
              </div>
            </div>
          </div>
        </section>

        <section
          className={`${container} flex flex-wrap gap-8 pt-12 pb-16 sm:gap-12 sm:pt-18 sm:pb-24`}
        >
          <div className="flex flex-[1_1_280px] flex-col gap-3">
            <span className="sv-eyebrow sv-muted">{g.faq.eyebrow}</span>
            <h2 className={h2}>{g.faq.heading}</h2>
          </div>
          <div className="flex min-w-0 flex-[999_1_520px] flex-col border-b border-base-300">
            {g.faq.items.map((item, i) => (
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
      </main>

      <footer className="relative bg-primary text-primary-content">
        <WaveEdge position="top" />
        <div
          className={`${container} flex flex-col items-center gap-6 pt-36 pb-12 text-center sm:pt-60 sm:pb-16`}
        >
          <h2 className="max-w-[18ch] text-[clamp(32px,4.5vw,52px)] leading-[1.15] font-bold tracking-[-0.02em]">
            {g.finalHeading}
          </h2>
          {buy}
        </div>
        <SiteFooterBar
          locale={locale}
          otherLocaleHref={`${site[otherLocale]}/${giftSlug[otherLocale]}`}
          className="border-t border-primary-content/15"
        />
      </footer>
    </div>
  );
}
