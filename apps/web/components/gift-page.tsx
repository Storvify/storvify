import type { Locale } from '@storvify/shared';
import type { Metadata } from 'next';
import { BookScene, SceneSteps, TalkScene } from '@/components/how-steps';
import { CheckIcon, ChevronRightIcon, GiftIcon } from '@/components/icons';
import { SiteFooterBar } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { EasySection, Faq } from '@/components/subpage';
import { WaveEdge } from '@/components/wave-edge';
import { GiftCard } from '@/components/gift-card';
import { sampleGiftCode } from '@/lib/brand';
import { appLinks, siteUrls } from '@/lib/app-url';
import { content, giftPrice, giftSlug, redeemHash, siteUrl } from '@/lib/content';
import { container, h2 } from '@/lib/layout';

// Gavesiden til den, der giver: storvify.dk/gave og storvify.com/gift.
// Tekst i [klammer] er forretningsregler, der ikke er afgjort endnu.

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

export async function GiftPage({ locale }: { locale: Locale }) {
  const t = content[locale];
  const g = t.giftPage;
  const otherLocale = locale === 'da' ? 'en' : 'da';
  const site = await siteUrls();
  const buyHref = (await appLinks(locale)).gifts;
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
    <div className="overflow-x-clip text-lg leading-relaxed">
      <meta property="og:type" content="product" />
      <meta property="product:price:amount" content={giftPrice.amount.toFixed(2)} />
      <meta property="product:price:currency" content={giftPrice.currency} />
      <meta property="product:availability" content="in stock" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(product).replace(/</g, '\\u003c') }}
      />
      <SiteHeader locale={locale} page="gift" />
      <header className="relative overflow-hidden bg-primary pb-28 text-primary-content sm:pb-52">
        <div
          className={`${container} grid items-center gap-14 pt-10 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20`}
        >
          <div className="flex flex-col gap-6">
            <h1 className="font-display text-[clamp(40px,5.2vw,76px)] leading-[1.03] font-bold tracking-[-0.03em] text-balance">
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
            {/* Til modtageren: åbner indløs-modalen (components/redeem-dialog.tsx).
                Samme kort som på appens opret konto og login, i lyse farver til
                den bordeaux top. */}
            <a
              href={`#${redeemHash[locale]}`}
              className="flex w-full max-w-md items-center gap-3 rounded-2xl bg-primary-content/10 px-4 py-3 text-base text-primary-content transition-colors hover:bg-primary-content/15"
            >
              <GiftIcon className="size-6 shrink-0 text-secondary" />
              <span className="flex-1 font-bold">{t.redeem.giftPagePrompt}</span>
              <span className="inline-flex items-center gap-0.5 font-bold">
                {t.redeem.giftPageLink}
                <ChevronRightIcon className="size-4" />
              </span>
            </a>
          </div>
          <GiftCard
            text={g.card}
            toName={g.card.toName}
            fromName={g.card.fromName}
            code={sampleGiftCode}
            label={g.card.label}
            className="mx-auto max-w-[560px] -rotate-3"
          />
        </div>
        <WaveEdge position="bottom" />
      </header>

      <main>
        <section
          id="how"
          className={`${container} flex flex-col gap-10 pt-16 pb-12 sm:gap-14 sm:pt-24 sm:pb-18`}
        >
          <h2 className={`${h2} max-w-3xl`}>{g.how.heading}</h2>
          <SceneSteps
            steps={g.how.steps}
            line="M570 150 H682 C 712 150, 710 92, 736 92 C 762 92, 758 132, 784 132 C 812 132, 812 76, 850 76 H 940"
            scenes={[
              // Gavebeviset på vej op af en kuvert.
              <div key="card" className="absolute top-2 left-1 h-[264px] w-[310px] -rotate-2">
                <span className="absolute inset-x-0 bottom-0 h-[190px] rounded-[10px] bg-base-300" />
                <GiftCard
                  text={g.card}
                  toName={g.card.toName}
                  fromName={g.card.fromName}
                  code={sampleGiftCode}
                  label={g.card.label}
                  className="absolute top-0 left-[15px] max-w-[280px]"
                />
                <svg
                  viewBox="0 0 310 150"
                  className="absolute inset-x-0 bottom-0 h-[150px] w-full drop-shadow-[0_-3px_6px_rgba(69,6,42,0.18)]"
                >
                  <path
                    d="M0 0 L155 78 L310 0 V140 Q310 150 300 150 H10 Q0 150 0 140 Z"
                    fill="#fffdf9"
                  />
                </svg>
              </div>,
              <TalkScene key="talk" scene={t.how.scene} />,
              <BookScene key="book" scene={t.how.scene} bookTitle={t.hero.bookTitle} />,
            ]}
          />
        </section>

        <EasySection {...g.easy} />

        <section className="bg-base-200">
          <div
            className={`${container} grid items-start gap-x-[clamp(40px,7vw,112px)] gap-y-14 py-20 sm:py-28 lg:grid-cols-2`}
          >
            <div className="flex flex-col gap-8">
              <h2 className={h2}>{g.includes.heading}</h2>
              <ul className="flex flex-col gap-4 text-xl">
                {g.includes.items.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <CheckIcon className="mt-1 size-6 flex-none" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col items-start gap-6">
              <p className="flex items-baseline gap-3">
                <span className="sv-muted text-xl">{t.gift.from}</span>
                <span className="font-display text-[clamp(72px,8vw,116px)] leading-[0.85] font-bold tracking-[-0.04em]">
                  {t.gift.price}
                </span>
              </p>
              <p className="max-w-[46ch] text-xl">{g.includes.priceNote}</p>
              {buy}
              <p className="sv-muted max-w-[56ch]">{g.includes.delivery}</p>
            </div>
          </div>
        </section>

        <Faq heading={g.faq.heading} items={g.faq.items} />
      </main>

      <footer className="relative bg-primary text-primary-content">
        <WaveEdge position="top" />
        <div
          className={`${container} flex flex-col items-center gap-8 pt-36 pb-16 text-center sm:pt-60 sm:pb-24`}
        >
          <h2 className="max-w-[18ch] font-display text-[clamp(34px,4.2vw,60px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance">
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
