import type { Locale } from '@storvify/shared';
import type { CSSProperties } from 'react';
import { HowSteps } from '@/components/how-steps';
import {
  ClockIcon,
  GlobeIcon,
  HomeIcon,
  LockIcon,
  MicIcon,
  PenIcon,
  PhoneIcon,
  PlayIcon,
  ShieldIcon,
} from '@/components/icons';
import { SiteHeader } from '@/components/site-header';
import { Faq, SubpageFinale, SubpageHero } from '@/components/subpage';
import { siteUrls } from '@/lib/app-url';
import { content, pageSlug } from '@/lib/content';
import { container, h2 } from '@/lib/layout';

// "Sådan virker det": storvify.dk/saadan-virker-det og storvify.com/how-it-works.

const easyIcons = [MicIcon, PhoneIcon, ClockIcon, PenIcon];
const trustIcons = [ShieldIcon, MicIcon, PenIcon, LockIcon, GlobeIcon, HomeIcon];
// Stemmens søjler i det talte svar: højde i procent.
const BARS = [35, 60, 90, 45, 75, 100, 55, 30, 70, 85, 40, 65, 95, 50, 30, 60, 80, 45];

/** Før og efter: det talte svar og den linje, der står i bogen. Pynt med rigtig tekst. */
function SaidToWritten({ t }: { t: (typeof content)[Locale]['howPage'] }) {
  return (
    <figure className="relative flex flex-col gap-5">
      <div className="flex flex-col gap-4 rounded-box bg-primary-content/5 p-6 ring-1 ring-primary-content/15 ring-inset sm:p-7">
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="flex size-12 flex-none items-center justify-center rounded-full bg-accent text-accent-content"
          >
            <MicIcon className="size-6" />
          </span>
          <span className="sv-muted text-[15px]">{t.said.label}</span>
          <span aria-hidden="true" className="ml-auto flex h-7 items-center gap-[3px]">
            {BARS.map((height, i) => (
              <span
                key={i}
                className="sv-voice w-[3px] rounded-full bg-accent"
                style={
                  { height: `${height}%`, animationDelay: `${-i * 0.37}s` } satisfies CSSProperties
                }
              />
            ))}
          </span>
        </div>
        <blockquote className="sv-muted text-lg leading-relaxed">“{t.said.text}”</blockquote>
      </div>

      {/* Siden i bogen ligger lidt skævt hen over det talte, som et ark papir. */}
      <div className="relative -mt-10 ml-6 rotate-[-1.5deg] rounded-[6px_18px_18px_6px] bg-base-100 px-7 py-6 text-base-content shadow-[0_40px_60px_-30px_rgba(0,0,0,0.6)] sm:ml-12">
        <figcaption className="sv-muted mb-2 text-[15px]">{t.written.label}</figcaption>
        <p className="font-display text-[22px] leading-snug font-bold tracking-[-0.01em] sm:text-2xl">
          {t.written.text}
        </p>
      </div>
    </figure>
  );
}

export async function HowPage({ locale }: { locale: Locale }) {
  const t = content[locale];
  const p = t.howPage;
  const site = await siteUrls();
  const listenHref = `${site[locale]}/${pageSlug.listen[locale]}`;

  return (
    <div className="overflow-x-clip text-lg leading-relaxed">
      <SiteHeader locale={locale} page="how" />
      <SubpageHero
        eyebrow={p.eyebrow}
        heading={p.heading}
        lead={p.lead}
        actions={
          <a
            href={listenHref}
            className="btn btn-ghost btn-lg h-14 self-start border-primary-content/30 px-7 font-medium text-primary-content hover:border-primary-content hover:bg-primary-content/10 max-sm:w-full"
          >
            <PlayIcon className="size-[18px] text-accent" />
            {p.listenLink}
          </a>
        }
      >
        <SaidToWritten t={p} />
      </SubpageHero>

      <main>
        <section
          className={`${container} flex flex-col gap-10 pt-16 pb-12 sm:gap-14 sm:pt-24 sm:pb-18`}
        >
          <h2 className={`${h2} max-w-2xl`}>{p.stepsHeading}</h2>
          <HowSteps steps={t.how.steps} scene={t.how.scene} bookTitle={t.hero.bookTitle} />
        </section>

        <section className="border-y border-base-300 bg-base-200">
          <div className={`${container} flex flex-wrap gap-8 py-16 sm:gap-12 sm:py-22`}>
            <div className="flex flex-[1_1_320px] flex-col gap-3">
              <span className="sv-eyebrow sv-muted">{p.easy.eyebrow}</span>
              <h2 className={h2}>{p.easy.heading}</h2>
            </div>
            <ul className="grid flex-[999_1_520px] grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-8">
              {p.easy.items.map((item, i) => {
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
          </div>
        </section>

        <section className={`${container} flex flex-col gap-8 pt-16 pb-4 sm:gap-10 sm:pt-24`}>
          <div className="flex max-w-2xl flex-col gap-3">
            <span className="sv-eyebrow sv-muted">{t.trust.eyebrow}</span>
            <h2 className={h2}>{t.trust.heading}</h2>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-6">
            {t.trust.items.map((item, i) => {
              const TrustIcon = trustIcons[i] ?? ShieldIcon;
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

        <Faq eyebrow={p.faq.eyebrow} heading={p.faq.heading} items={p.faq.items} />
      </main>

      <SubpageFinale
        locale={locale}
        page="how"
        heading={p.finalHeading}
        secondary={{ href: listenHref, label: p.listenLink }}
      />
    </div>
  );
}
