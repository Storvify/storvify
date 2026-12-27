import type { Locale } from '@storvify/shared';
import { BookCover } from '@/components/book-cover';
import { GiftCard } from '@/components/gift-card';
import { CheckIcon } from '@/components/icons';
import { LengthPicker } from '@/components/length-picker';
import { SiteHeader } from '@/components/site-header';
import { Faq, SubpageFinale, SubpageHero } from '@/components/subpage';
import { LogoS } from '@/components/wordmark';
import { appLinks } from '@/lib/app-url';
import { sampleGiftCode } from '@/lib/brand';
import { content, giftPrice } from '@/lib/content';
import { container, h2 } from '@/lib/layout';
import { bookPricing, libraryPricing } from '@/lib/pricing';

// "Priser": storvify.dk/priser og storvify.com/pricing.

// Bøgerne på hylden: de to første er med i prisen, resten kræver abonnement.
const freeSpines = ['h-[168px] w-12 bg-primary', 'h-[158px] w-10 bg-[#8f1845]'];
const paidSpines = [
  'h-[164px] w-12 bg-[#a83a52]',
  'h-[172px] w-10 bg-primary',
  'h-[156px] w-11 bg-[#d8434f]',
  'h-[168px] w-12 bg-[#8f1845]',
  // Den sidste læner sig op ad de andre: der er plads til flere.
  'h-[160px] w-10 origin-bottom-left translate-x-[21px] -rotate-[7deg] bg-primary',
];

function Shelf({ spines }: { spines: string[] }) {
  return (
    <div
      aria-hidden="true"
      className="flex h-[190px] items-end gap-px border-b-8 border-base-300 pl-5"
    >
      {spines.map((spine) => (
        <span
          key={spine}
          className={`flex flex-none flex-col items-center justify-between rounded-[5px_5px_2px_2px] py-3.5 ${spine}`}
        >
          <span className="h-2 w-full border-y border-white/45" />
          <LogoS className="h-[18px] w-auto" stroke="#fcf6ea" strokeWidth={11} />
        </span>
      ))}
    </div>
  );
}

function Tier({
  title,
  amount,
  unit,
  body,
}: {
  title: string;
  amount: number;
  unit: string;
  body: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-xl font-bold">{title}</h3>
      <p className="flex items-baseline gap-2">
        <span className="font-display text-5xl font-bold tracking-[-0.03em] tabular-nums">
          {amount}
        </span>
        <span className="sv-muted">{unit}</span>
      </p>
      <p className="sv-muted">{body}</p>
    </div>
  );
}

export async function PricePage({ locale }: { locale: Locale }) {
  const t = content[locale];
  const p = t.pricePage;
  const app = await appLinks(locale);
  const signupHref = app.signup;
  const giftBuyHref = app.gifts;
  const currency = p.picker.currency;

  const card = t.giftPage.card;

  return (
    <div className="overflow-x-clip text-lg leading-relaxed">
      <SiteHeader locale={locale} page="price" />
      <SubpageHero
        heading={p.heading}
        lead={p.lead}
        actions={
          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:gap-6">
            <a
              href={signupHref}
              className="btn btn-secondary btn-lg h-14 px-8 font-bold max-sm:w-full"
            >
              {t.hero.cta}
            </a>
            <a href={giftBuyHref} className="sv-muted link self-center text-base sm:self-auto">
              {p.ways.gift.cta}
            </a>
          </div>
        }
      >
        {/* Prisen står direkte på bordeaux, med det der er med i den. */}
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-2">
            <p className="flex items-baseline gap-3">
              <span className="sv-muted text-xl">{p.ways.self.from}</span>
              <span className="font-display text-[clamp(64px,6.5vw,96px)] leading-[0.9] font-bold tracking-[-0.04em]">
                {bookPricing.base}
              </span>
              <span className="sv-muted text-xl">{currency}</span>
            </p>
            <p className="sv-muted text-lg">{p.priceNote}</p>
          </div>
          <ul className="flex flex-col gap-3 border-t border-primary-content/20 pt-8">
            {p.included.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <CheckIcon className="mt-1 size-6 flex-none text-secondary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </SubpageHero>

      <main>
        <section
          className={`${container} flex flex-col gap-16 pt-16 pb-20 sm:gap-24 sm:pt-24 sm:pb-32`}
        >
          <LengthPicker
            t={p.picker}
            bookTitle={t.hero.bookTitle}
            intro={
              <div className="flex max-w-2xl flex-col gap-4">
                <h2 className={h2}>{p.picker.label}</h2>
                <p className="sv-muted">{p.picker.note}</p>
              </div>
            }
          />
          <div className="grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="flex flex-col gap-3">
              <h3 className="font-display text-[clamp(26px,2.4vw,34px)] leading-tight font-bold tracking-[-0.02em]">
                {p.steps.heading}
              </h3>
              <p className="sv-muted max-w-[44ch]">{p.steps.note}</p>
            </div>
            <dl className="flex flex-col border-b border-base-300 text-xl">
              {[
                { label: p.steps.base, amount: bookPricing.base },
                ...bookPricing.steps.map((step) => ({
                  label: p.steps.extra(step.pages),
                  amount: step.amount,
                })),
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex justify-between gap-6 border-t border-base-300 py-4"
                >
                  <dt>{row.label}</dt>
                  <dd className="font-bold whitespace-nowrap tabular-nums">
                    {row.amount} {currency}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* De to måder at købe på: bogen til dig selv, gavebeviset til en anden. */}
        <section className={`${container} flex flex-col gap-10 pb-20 sm:gap-14 sm:pb-32`}>
          <h2 className={h2}>{p.ways.heading}</h2>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-10 rounded-[28px] bg-primary p-[clamp(24px,4vw,56px)] text-primary-content">
              <div className="flex h-[210px] items-center pl-2">
                <BookCover title={t.hero.bookTitle} className="rotate-3 text-[10px]" />
              </div>
              <div className="flex flex-1 flex-col items-start gap-4">
                <h3 className="font-display text-[clamp(28px,2.8vw,38px)] leading-tight font-bold tracking-[-0.02em]">
                  {p.ways.self.title}
                </h3>
                <p className="sv-muted">{p.ways.self.body}</p>
                <p className="mt-auto pt-2 text-xl font-bold">
                  {p.ways.self.from} {bookPricing.base} {currency}
                </p>
                <a
                  href={signupHref}
                  className="btn btn-secondary btn-lg h-14 px-8 font-bold max-sm:w-full"
                >
                  {t.hero.cta}
                </a>
              </div>
            </div>
            <div className="flex flex-col gap-10 rounded-[28px] bg-base-200 p-[clamp(24px,4vw,56px)]">
              <div className="flex h-[210px] items-center">
                <GiftCard
                  text={card}
                  toName={card.toName}
                  fromName={card.fromName}
                  code={sampleGiftCode}
                  label={card.label}
                  className="max-w-[310px] -rotate-3"
                />
              </div>
              <div className="flex flex-1 flex-col items-start gap-4">
                <h3 className="font-display text-[clamp(28px,2.8vw,38px)] leading-tight font-bold tracking-[-0.02em]">
                  {p.ways.gift.title}
                </h3>
                <p className="sv-muted">{p.ways.gift.body}</p>
                <p className="mt-auto pt-2 text-xl font-bold">
                  {p.ways.self.from} {giftPrice.amount} {currency}
                </p>
                <a
                  href={giftBuyHref}
                  className="btn btn-primary btn-lg h-14 px-8 font-bold max-sm:w-full"
                >
                  {p.ways.gift.cta}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Biblioteket som en hylde: abonnementet begynder ved den tredje bog. */}
        <section className="bg-base-200">
          <div className={`${container} flex flex-col gap-14 py-20 sm:py-28`}>
            <div className="grid gap-x-16 gap-y-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
              <h2 className={`${h2} max-w-[14ch]`}>{p.library.heading}</h2>
              <p className="sv-muted">{p.library.lead}</p>
            </div>
            <div className="grid gap-x-10 gap-y-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <div className="flex flex-col gap-7">
                <Shelf spines={freeSpines} />
                <Tier {...p.library.free} amount={0} unit={currency} />
              </div>
              <div className="flex flex-col gap-7">
                <Shelf spines={paidSpines} />
                <div className="grid gap-10 sm:grid-cols-2">
                  <Tier {...p.library.monthly} amount={libraryPricing.monthly} />
                  <Tier {...p.library.yearly} amount={libraryPricing.yearly} />
                </div>
              </div>
            </div>
            <p className="max-w-[68ch]">{p.library.kept}</p>
          </div>
        </section>

        <Faq heading={p.faq.heading} items={p.faq.items} />
      </main>

      <SubpageFinale
        locale={locale}
        page="price"
        heading={p.finalHeading}
        secondary={{ href: giftBuyHref, label: p.ways.gift.cta }}
      />
    </div>
  );
}
