import type { Locale } from '@storvify/shared';
import { CheckIcon, GiftIcon, MicIcon } from '@/components/icons';
import { LengthPicker } from '@/components/length-picker';
import { SiteHeader } from '@/components/site-header';
import { container, Faq, h2, SubpageFinale, SubpageHero } from '@/components/subpage';
import { appUrl } from '@/lib/app-url';
import { content, giftPrice } from '@/lib/content';
import { bookPricing, libraryPricing } from '@/lib/pricing';

// "Priser": storvify.dk/priser og storvify.com/pricing.

export async function PricePage({ locale }: { locale: Locale }) {
  const t = content[locale];
  const p = t.pricePage;
  const app = await appUrl();
  const signupHref = `${app}/signup?lang=${locale}`;
  const giftBuyHref = `${app}/gifts?lang=${locale}`;
  const currency = p.picker.currency;

  const libraryTiers = [
    { ...p.library.free, amount: 0, unit: '' },
    { ...p.library.monthly, amount: libraryPricing.monthly },
    { ...p.library.yearly, amount: libraryPricing.yearly },
  ];

  return (
    <div className="overflow-x-clip text-lg leading-relaxed">
      <SiteHeader locale={locale} page="price" />
      <SubpageHero
        eyebrow={p.eyebrow}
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
              <span className="sv-muted text-2xl">{p.ways.self.from}</span>
              <span className="sv-grad-text font-display text-[clamp(96px,12vw,160px)] leading-[0.85] font-bold tracking-[-0.04em]">
                {bookPricing.base}
              </span>
              <span className="sv-muted text-2xl">{currency}</span>
            </p>
            <p className="sv-muted text-xl">{p.priceNote}</p>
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
        {/* Længden: vælgeren til venstre, trinene bag prisen til højre. */}
        <section
          className={`${container} flex flex-wrap gap-x-24 gap-y-14 pt-20 pb-16 sm:pt-32 sm:pb-24`}
        >
          <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-10">
            <div className="flex max-w-2xl flex-col gap-4">
              <h2 className={h2}>{p.picker.label}</h2>
              <p className="sv-muted">{p.picker.note}</p>
            </div>
            <LengthPicker t={p.picker} />
          </div>
          <div className="flex flex-[1_1_320px] flex-col gap-5 lg:pt-3">
            <h3 className="text-xl font-bold">{p.steps.heading}</h3>
            <dl className="flex flex-col border-b border-base-300">
              <div className="flex justify-between gap-6 border-t border-base-300 py-4">
                <dt>{p.steps.base}</dt>
                <dd className="font-bold whitespace-nowrap tabular-nums">
                  {bookPricing.base} {currency}
                </dd>
              </div>
              {bookPricing.steps.map((step) => (
                <div
                  key={step.pages}
                  className="flex justify-between gap-6 border-t border-base-300 py-4"
                >
                  <dt>{p.steps.extra(step.pages)}</dt>
                  <dd className="font-bold whitespace-nowrap tabular-nums">
                    {step.amount} {currency}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="sv-muted text-[15px]">{p.steps.note}</p>
          </div>
        </section>

        {/* De to måder at købe på. */}
        <section className={`${container} flex flex-col gap-10 pb-20 sm:pb-32`}>
          <h2 className={h2}>{p.ways.heading}</h2>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="card border border-base-300 bg-base-200">
              <div className="card-body gap-5 p-8 sm:p-12">
                <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-content">
                  <MicIcon className="size-7" />
                </span>
                <h3 className="text-[28px] leading-tight font-bold">{p.ways.self.title}</h3>
                <p className="sv-muted">{p.ways.self.body}</p>
                <p className="mt-auto flex items-baseline gap-2 pt-4">
                  <span className="sv-muted">{p.ways.self.from}</span>
                  <span className="text-5xl font-bold tracking-[-0.02em] tabular-nums">
                    {bookPricing.base}
                  </span>
                  <span className="sv-muted">{currency}</span>
                </p>
                <a
                  href={signupHref}
                  className="btn btn-primary btn-lg h-14 self-start px-8 font-bold max-sm:w-full"
                >
                  {t.hero.cta}
                </a>
              </div>
            </div>
            <div className="card border border-base-300 bg-base-200">
              <div className="card-body gap-5 p-8 sm:p-12">
                <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-secondary-content">
                  <GiftIcon className="size-7" />
                </span>
                <h3 className="text-[28px] leading-tight font-bold">{p.ways.gift.title}</h3>
                <p className="sv-muted">{p.ways.gift.body}</p>
                <p className="mt-auto flex items-baseline gap-2 pt-4">
                  <span className="text-5xl font-bold tracking-[-0.02em] tabular-nums">
                    {giftPrice.amount}
                  </span>
                  <span className="sv-muted">{currency}</span>
                </p>
                <a
                  href={giftBuyHref}
                  className="btn btn-secondary btn-lg h-14 self-start px-8 font-bold max-sm:w-full"
                >
                  {p.ways.gift.cta}
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-base-300 bg-base-200">
          <div className={`${container} flex flex-col gap-12 py-20 sm:py-28`}>
            <div className="flex max-w-2xl flex-col gap-3">
              <span className="sv-eyebrow sv-muted">{p.library.eyebrow}</span>
              <h2 className={h2}>{p.library.heading}</h2>
              <p className="sv-muted">{p.library.lead}</p>
            </div>
            <ul className="grid gap-x-14 gap-y-10 md:grid-cols-3">
              {libraryTiers.map((tier) => (
                <li key={tier.title} className="flex flex-col gap-3 border-t-2 border-primary pt-5">
                  <h3 className="text-xl font-bold">{tier.title}</h3>
                  <p className="flex items-baseline gap-2">
                    <span className="text-5xl font-bold tracking-[-0.03em] tabular-nums">
                      {tier.amount}
                    </span>
                    <span className="sv-muted">{tier.unit || currency}</span>
                  </p>
                  <p className="sv-muted">{tier.body}</p>
                </li>
              ))}
            </ul>
            <p className="max-w-2xl">{p.library.kept}</p>
          </div>
        </section>

        <Faq eyebrow={p.faq.eyebrow} heading={p.faq.heading} items={p.faq.items} />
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
