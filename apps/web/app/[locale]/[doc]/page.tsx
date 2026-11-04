import { CONTACT_EMAIL, legal, legalSlugs, LocaleSchema, type LegalDoc, type Locale } from '@storvify/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  BookIcon,
  GlobeIcon,
  HeartIcon,
  HomeIcon,
  LockIcon,
  MicIcon,
  ShieldIcon,
  TrashIcon,
} from '@/components/icons';
import { Wordmark } from '@/components/wordmark';
import { content, siteUrl } from '@/lib/content';

// Privatliv og vilkår med samme tekst som modalen i appen (@storvify/shared).
// Adressen følger domænets sprog: /privatliv og /vilkaar på .dk, /privacy og
// /terms på .com. Opbygningen er lånt fra Rankys PolicyTemplate: titel,
// fire korte løfter med ikoner og derefter afsnittene.

export const dynamicParams = false;

const docs: LegalDoc[] = ['privacy', 'terms'];
const highlightIcons: Record<LegalDoc, typeof ShieldIcon[]> = {
  privacy: [ShieldIcon, GlobeIcon, LockIcon, TrashIcon],
  terms: [BookIcon, MicIcon, HeartIcon, HomeIcon],
};

const container = 'mx-auto max-w-[1248px] px-[clamp(16px,6vw,96px)]';

export function generateStaticParams(): { locale: Locale; doc: string }[] {
  return LocaleSchema.options.flatMap((locale) =>
    docs.map((doc) => ({ locale, doc: legalSlugs[locale][doc] })),
  );
}

async function resolve(params: Promise<{ locale: string; doc: string }>) {
  const { locale: rawLocale, doc: slug } = await params;
  const locale = LocaleSchema.parse(rawLocale);
  const doc = docs.find((d) => legalSlugs[locale][d] === slug);
  if (!doc) notFound();
  return { locale, doc };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; doc: string }>;
}): Promise<Metadata> {
  const { locale, doc } = await resolve(params);
  return {
    title: `${legal[locale][doc].title} – Storvify`,
    alternates: {
      languages: {
        da: `${siteUrl.da}/${legalSlugs.da[doc]}`,
        en: `${siteUrl.en}/${legalSlugs.en[doc]}`,
      },
    },
  };
}

export default async function LegalPage({
  params,
}: {
  params: Promise<{ locale: string; doc: string }>;
}) {
  const { locale, doc } = await resolve(params);
  const t = content[locale];
  const page = legal[locale][doc];
  const icons = highlightIcons[doc];
  const otherLocale = locale === 'da' ? 'en' : 'da';

  return (
    <div className="text-lg leading-relaxed">
      <header className="bg-primary text-primary-content">
        <div className={`${container} flex flex-wrap items-center justify-between gap-4 py-6`}>
          <a href={siteUrl[locale]} aria-label={t.home}>
            <Wordmark />
          </a>
          <a href={siteUrl[locale]} className="link-hover text-base font-medium">
            {t.legal.back}
          </a>
        </div>
        <div className={`${container} flex flex-col items-center gap-3 pt-12 pb-16 text-center`}>
          <h1 className="font-display text-[clamp(40px,5vw,64px)] leading-[1.06] font-bold tracking-[-0.03em]">
            {page.title}
          </h1>
          <p className="sv-muted text-base">{page.updated}</p>
        </div>
      </header>

      <main>
        <section className="border-b border-base-300">
          <ul className={`${container} grid grid-cols-2 gap-4 py-10 md:grid-cols-4`}>
            {t.legal.highlights[doc].map((label, i) => {
              const Icon = icons[i] ?? ShieldIcon;
              return (
                <li key={label} className="flex flex-col items-center gap-3 p-2 text-center">
                  <span className="flex size-12 items-center justify-center rounded-full bg-base-200">
                    <Icon className="size-6 text-primary" />
                  </span>
                  <span className="text-base font-bold">{label}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="mx-auto flex max-w-3xl flex-col gap-10 px-4 py-16 md:py-20">
          {page.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-[clamp(24px,3vw,30px)] leading-tight font-bold tracking-[-0.01em]">
                {section.heading}
              </h2>
              {section.body.map((paragraph) => (
                <p key={paragraph} className="sv-muted mt-3">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}

          <div className="flex flex-col items-center gap-4 border-t border-base-300 pt-12 text-center">
            <p className="sv-muted text-base">{t.legal.question}</p>
            <a href={`mailto:${CONTACT_EMAIL}`} className="btn btn-primary btn-lg px-8 font-bold">
              {t.legal.write}
            </a>
          </div>
        </div>
      </main>

      <footer className="bg-primary text-primary-content">
        <div
          className={`${container} sv-muted flex flex-wrap items-center justify-between gap-x-8 gap-y-5 py-10 text-[15px]`}
        >
          <span>{t.footer.copyright}</span>
          <nav aria-label={t.footer.label} className="flex flex-wrap gap-x-6 gap-y-2">
            <a href={`${siteUrl[locale]}/${legalSlugs[locale].privacy}`} className="link-hover">
              {t.footer.privacy}
            </a>
            <a href={`${siteUrl[locale]}/${legalSlugs[locale].terms}`} className="link-hover">
              {t.footer.terms}
            </a>
            <a href={`mailto:${CONTACT_EMAIL}`} className="link-hover">
              {t.footer.contact}
            </a>
            <a
              href={`${siteUrl[otherLocale]}/${legalSlugs[otherLocale][doc]}`}
              lang={otherLocale}
              className="link-hover"
            >
              {t.footer.otherLanguage}
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
