import type { Locale } from '@storvify/shared';
import type { Metadata } from 'next';
import { CheckIcon, ClockIcon, MicIcon, PenIcon, PhoneIcon } from '@/components/icons';
import { SiteFooterBar } from '@/components/site-footer';
import { WaveEdge } from '@/components/wave-edge';
import { Wordmark } from '@/components/wordmark';
import { appUrl, siteUrls } from '@/lib/app-url';
import { content, giftPrice, giftSlug, siteUrl } from '@/lib/content';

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

// Gavebeviset som genstand: det, giveren står med i hånden, er sidens billede.
function GiftCard({ locale }: { locale: Locale }) {
  const card = content[locale].giftPage.card;
  return (
    <div
      role="img"
      aria-label={card.label}
      className="relative mx-auto w-full max-w-[400px] -rotate-3 overflow-hidden rounded-[20px] bg-base-100 p-7 text-base-content shadow-[0_40px_60px_-30px_rgba(0,0,0,0.6)] sm:p-8"
    >
      <span aria-hidden="true" className="absolute inset-y-0 right-7 w-4 bg-secondary sm:right-8" />
      <div className="relative flex flex-col gap-6 pr-10">
        <div className="flex items-baseline justify-between gap-4">
          <span className="font-display text-2xl font-bold tracking-[-0.02em] text-primary">
            Storvify
          </span>
          <span className="sv-eyebrow sv-muted">{card.title}</span>
        </div>
        <p className="font-display text-[26px] leading-tight font-bold text-primary">{card.line}</p>
        <dl className="grid grid-cols-2 gap-4 text-base">
          <div>
            <dt className="sv-muted text-sm">{card.to}</dt>
            <dd className="font-bold">{card.toName}</dd>
          </div>
          <div>
            <dt className="sv-muted text-sm">{card.from}</dt>
            <dd className="font-bold">{card.fromName}</dd>
          </div>
        </dl>
        <div className="flex items-center justify-between gap-4 border-t border-dashed border-base-300 pt-4 text-sm">
          <span className="sv-muted">{card.code}</span>
          <span className="font-bold tracking-[0.15em]">{sampleCode}</span>
        </div>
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
            <h1 className="font-display text-[clamp(36px,5vw,68px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance">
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
