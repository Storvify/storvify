import type { Locale } from '@storvify/shared';
import { ENV } from 'varlock/env';
import { ContactForm } from '@/components/contact-form';
import { ChevronRightIcon } from '@/components/icons';
import { SiteFooterBar } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { SubpageHero } from '@/components/subpage';
import { WaveEdge } from '@/components/wave-edge';
import { siteUrls } from '@/lib/app-url';
import { content, pageSlug, redeemHash } from '@/lib/content';
import { container } from '@/lib/layout';

// Kontaktsiden: storvify.dk/kontakt og storvify.com/contact. Den linkes kun fra
// "Skriv til os" på privatliv, vilkår og slet konto, og må ikke i menu, footer
// eller søgemaskiner. Beskeden bliver en sag i admin (docs/DOMAIN.md, "Sager").

export async function ContactPage({ locale }: { locale: Locale }) {
  const p = content[locale].contactPage;
  const site = await siteUrls();
  const otherLocale = locale === 'da' ? 'en' : 'da';
  const page = (key: keyof typeof pageSlug) => `${site[locale]}/${pageSlug[key][locale]}`;
  const answers = [
    { href: page('how'), label: p.answers.how },
    { href: page('price'), label: p.answers.price },
    { href: `#${redeemHash[locale]}`, label: p.answers.redeem },
    { href: page('deleteAccount'), label: p.answers.deleteAccount },
  ];

  return (
    <div className="overflow-x-clip text-lg leading-relaxed">
      <SiteHeader locale={locale} page="contact" />
      <SubpageHero heading={p.heading} lead={p.lead} />

      <main
        className={`${container} grid gap-16 pt-10 pb-20 sm:pt-14 sm:pb-28 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-20`}
      >
        <ContactForm locale={locale} apiUrl={ENV.API_URL} text={p.form} />

        <section aria-labelledby="contact-answers">
          <h2 id="contact-answers" className="text-xl leading-snug font-bold">
            {p.answers.heading}
          </h2>
          <ul className="mt-4 border-b border-base-300">
            {answers.map(({ href, label }) => (
              <li key={href} className="border-t border-base-300">
                <a
                  href={href}
                  className="link-hover flex min-h-14 items-center justify-between gap-3 py-3 leading-snug font-medium"
                >
                  {label}
                  <ChevronRightIcon className="size-5 shrink-0" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="relative bg-primary pt-24 text-primary-content sm:pt-36">
        <WaveEdge position="top" />
        <SiteFooterBar
          locale={locale}
          otherLocaleHref={`${site[otherLocale]}/${pageSlug.contact[otherLocale]}`}
        />
      </footer>
    </div>
  );
}
