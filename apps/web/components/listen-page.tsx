import type { Locale } from '@storvify/shared';
import { notFound } from 'next/navigation';
import { ExamplePlayer } from '@/components/example-player';
import { ShieldIcon } from '@/components/icons';
import { SiteHeader } from '@/components/site-header';
import { SubpageFinale, SubpageHero } from '@/components/subpage';
import { siteUrls } from '@/lib/app-url';
import { content, giftSlug } from '@/lib/content';
import { landingExample } from '@/lib/example';
import { container, h2 } from '@/lib/layout';

// "Hør et eksempel": storvify.dk/hoer-et-eksempel og storvify.com/hear-an-example.

export async function ListenPage({ locale }: { locale: Locale }) {
  const landing = await landingExample();
  if (!landing) notFound();
  const example = landing[locale];
  const t = content[locale];
  const p = t.listenPage;
  const site = await siteUrls();

  return (
    <div className="overflow-x-clip text-lg leading-relaxed">
      <SiteHeader locale={locale} page="listen" />
      <SubpageHero heading={p.heading} lead={p.lead}>
        <ExamplePlayer t={p.player} example={example} src={landing.audioUrl} />
      </SubpageHero>

      <main>
        {/* Kapitlet sat som en side i bogen. */}
        <section
          className={`${container} grid items-start gap-x-16 gap-y-10 pt-16 pb-20 sm:pt-24 sm:pb-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}
        >
          <div className="flex flex-col gap-4 lg:pt-10">
            <h2 className={h2}>{p.read.heading}</h2>
            <p className="sv-muted max-w-[44ch]">{p.read.lead}</p>
          </div>
          <article className="rounded-[6px_22px_22px_6px] bg-[#fffdf9] px-[clamp(28px,6vw,88px)] py-[clamp(40px,5.5vw,80px)] font-book shadow-[0_40px_60px_-40px_rgba(69,6,42,0.45)]">
            <p className="sv-muted">{example.chapter}</p>
            <h3 className="mt-2 text-[clamp(30px,3.4vw,46px)] leading-tight font-medium">
              {example.title}
            </h3>
            <div className="mt-8 flex max-w-[58ch] flex-col gap-5 text-[clamp(20px,1.6vw,23px)] leading-[1.65]">
              {example.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </article>
        </section>

        <section
          className={`${container} grid gap-x-16 gap-y-6 pb-24 sm:pb-36 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}
        >
          <h2 className={h2}>{t.listen.heading}</h2>
          <div className="flex max-w-[60ch] flex-col gap-5 lg:pt-3">
            <p className="text-xl">{t.listen.lead}</p>
            <p className="sv-muted flex items-start gap-3">
              <ShieldIcon className="mt-0.5 size-6 flex-none" />
              <span>{t.listen.consent}</span>
            </p>
          </div>
        </section>
      </main>

      <SubpageFinale
        locale={locale}
        page="listen"
        heading={p.finalHeading}
        secondary={{ href: `${site[locale]}/${giftSlug[locale]}`, label: t.nav.gift }}
      />
    </div>
  );
}
