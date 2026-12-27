import type { Locale } from '@storvify/shared';
import { ExamplePlayer } from '@/components/example-player';
import { HowSteps } from '@/components/how-steps';
import { MicIcon, PlayIcon, ShieldIcon } from '@/components/icons';
import { SiteHeader } from '@/components/site-header';
import { EasySection, Faq, SubpageFinale, SubpageHero } from '@/components/subpage';
import { Trust } from '@/components/trust';
import { content } from '@/lib/content';
import { landingExample } from '@/lib/example';
import { container, h2 } from '@/lib/layout';

// "Sådan virker det": storvify.dk/saadan-virker-det og storvify.com/how-it-works.

export async function HowPage({ locale }: { locale: Locale }) {
  const t = content[locale];
  const p = t.howPage;
  // Eksemplet vises først, når lyden ligger der.
  const landing = await landingExample();
  const example = landing?.[locale];
  const e = t.example;

  return (
    <div className="overflow-x-clip text-lg leading-relaxed">
      <SiteHeader locale={locale} page="how" />
      <SubpageHero
        heading={p.heading}
        lead={p.lead}
        actions={example && (
          <a
            href="#listen"
            className="btn btn-lg h-14 self-start border-0 bg-primary-content/10 px-7 font-medium text-primary-content shadow-none hover:bg-primary-content/20 max-sm:w-full"
          >
            <PlayIcon className="size-[18px] text-accent" />
            {p.listenLink}
          </a>
        )}
      >
        {/* Et uddrag af en samtale: Storvify spørger, lytter og spørger ind. */}
        <div role="img" aria-label={p.talk.label} className="flex flex-col gap-4 text-xl">
          <p className="max-w-[85%] self-start rounded-[24px_24px_24px_6px] bg-primary-content/12 px-6 py-4 font-display text-[26px] leading-[1.2] font-bold">
            {p.talk.question}
          </p>
          <p className="flex max-w-[92%] items-center gap-4 self-end rounded-[24px_24px_6px_24px] bg-[#fffdf9] py-4 pr-6 pl-4 text-base-content">
            <span className="flex size-12 flex-none items-center justify-center rounded-full bg-secondary text-secondary-content">
              <MicIcon className="size-6" />
            </span>
            {p.talk.answer}
          </p>
          <p className="max-w-[85%] self-start rounded-[24px_24px_24px_6px] bg-primary-content/12 px-6 py-4 font-display text-[26px] leading-[1.2] font-bold">
            {p.talk.followUp}
          </p>
        </div>
      </SubpageHero>

      <main>
        <section
          className={`${container} flex flex-col gap-10 pt-16 pb-12 sm:gap-14 sm:pt-24 sm:pb-18`}
        >
          <h2 className={`${h2} max-w-2xl`}>{p.stepsHeading}</h2>
          <HowSteps {...t.how} bookTitle={t.hero.bookTitle} />
        </section>

        {/* "Hør et eksempel": afspilleren og uddraget sat som en side i bogen. */}
        {landing && example && (
          <section id="listen" className={`${container} scroll-mt-24 py-8 sm:py-12`}>
            <div className="grid items-start gap-x-16 gap-y-10 rounded-[28px] bg-primary px-[clamp(16px,4.5vw,64px)] py-[clamp(32px,4.5vw,64px)] text-primary-content sm:rounded-[36px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <div className="flex flex-col gap-6">
                <h2 className={h2}>{e.heading}</h2>
                <p className="sv-muted">{e.lead}</p>
                <ExamplePlayer t={e.player} example={example} src={landing.audioUrl} />
                <p className="sv-muted flex items-start gap-3 text-base">
                  <ShieldIcon className="mt-0.5 size-6 flex-none" />
                  <span>{e.consent}</span>
                </p>
              </div>
              <article className="rounded-[6px_22px_22px_6px] bg-[#fffdf9] px-[clamp(24px,4vw,56px)] py-[clamp(32px,4vw,56px)] font-book text-base-content">
                <p className="sv-muted">{example.chapter}</p>
                <h3 className="mt-2 text-[clamp(28px,2.6vw,38px)] leading-tight font-medium">
                  {example.title}
                </h3>
                <div className="mt-6 flex max-w-[58ch] flex-col gap-4 text-xl leading-[1.65]">
                  {example.paragraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              </article>
            </div>
          </section>
        )}

        <EasySection heading={p.easy.heading} items={p.easy.items} />

        <Trust t={t.trust} />

        <Faq heading={p.faq.heading} items={p.faq.items} />
      </main>

      <SubpageFinale
        locale={locale}
        page="how"
        heading={p.finalHeading}
      />
    </div>
  );
}
