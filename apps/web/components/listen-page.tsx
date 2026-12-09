import type { Locale } from '@storvify/shared';
import { ExamplePlayer } from '@/components/example-player';
import { ShieldIcon } from '@/components/icons';
import { SiteHeader } from '@/components/site-header';
import { SubpageFinale, SubpageHero } from '@/components/subpage';
import { siteUrls } from '@/lib/app-url';
import { content, giftSlug } from '@/lib/content';
import { container, h2 } from '@/lib/layout';

// "Hør et eksempel": storvify.dk/hoer-et-eksempel og storvify.com/hear-an-example.

// Lydfilen til eksemplet. Der er ingen endnu: den skal komme fra en fortæller,
// der har sagt ja til at dele sit kapitel og sin stemme. Læg den i public/ og
// sæt stien her, fx '/audio/eksempel.mp3'.
const exampleAudioSrc: string | null = null;

export async function ListenPage({ locale }: { locale: Locale }) {
  const t = content[locale];
  const p = t.listenPage;
  const site = await siteUrls();

  return (
    <div className="overflow-x-clip text-lg leading-relaxed">
      <SiteHeader locale={locale} page="listen" />
      <SubpageHero eyebrow={p.eyebrow} heading={p.heading} lead={p.lead}>
        <ExamplePlayer t={p.player} src={exampleAudioSrc} />
      </SubpageHero>

      <main>
        <section
          className={`${container} flex flex-wrap gap-8 pt-16 pb-12 sm:gap-12 sm:pt-24 sm:pb-18`}
        >
          <div className="flex flex-[1_1_300px] flex-col gap-3">
            <span className="sv-eyebrow sv-muted">{p.read.eyebrow}</span>
            <h2 className={h2}>{p.read.heading}</h2>
            <p className="sv-muted">{p.read.lead}</p>
          </div>
          {/* Kapitlet sat som en side i bogen: smal spalte og luft omkring. */}
          <article className="flex min-w-0 flex-[999_1_560px] flex-col gap-5 rounded-[8px_24px_24px_8px] border border-base-300 bg-base-200 px-[clamp(24px,6vw,72px)] py-[clamp(32px,5vw,64px)]">
            <span className="sv-muted text-[15px]">{p.player.chapter}</span>
            <h3 className="font-display text-[clamp(28px,3vw,36px)] leading-tight font-bold tracking-[-0.01em]">
              {p.player.title}
            </h3>
            <div className="flex max-w-[60ch] flex-col gap-4 text-xl leading-[1.7]">
              {p.read.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </article>
        </section>

        <section className="border-y border-base-300 bg-base-200">
          <div className={`${container} flex flex-col gap-4 py-16 sm:py-22`}>
            <span className="sv-eyebrow sv-muted">{t.listen.eyebrow}</span>
            <h2 className={`${h2} max-w-2xl`}>{t.listen.heading}</h2>
            <p className="sv-muted max-w-2xl">{t.listen.lead}</p>
            <p className="flex max-w-2xl items-start gap-3 pt-2">
              <ShieldIcon className="mt-1 size-6 flex-none" />
              <span>{t.listen.consent}</span>
            </p>
          </div>
        </section>
      </main>

      <div className="h-16 sm:h-24" />
      <SubpageFinale
        locale={locale}
        page="listen"
        heading={p.finalHeading}
        secondary={{ href: `${site[locale]}/${giftSlug[locale]}`, label: t.nav.gift }}
      />
    </div>
  );
}
