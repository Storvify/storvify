import { legal, legalSlugs, LocaleSchema, type LegalDoc, type Locale } from '@storvify/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocumentHeader } from '@/components/document-header';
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
import { SiteFooterBar } from '@/components/site-footer';
import { WaveEdge } from '@/components/wave-edge';
import { siteUrls } from '@/lib/app-url';
import { content, pageSlug, siteUrl } from '@/lib/content';
import { container } from '@/lib/layout';

// Privatliv og vilkår med samme tekst som modalen i appen (@storvify/shared).
// Adressen følger domænets sprog: /privatliv og /vilkaar på .dk, /privacy og
// /terms på .com. Opbygningen er lånt fra Rankys PolicyTemplate: titel,
// fire korte løfter med ikoner og derefter afsnittene med en indholdsliste.

export const dynamicParams = false;

const docs: LegalDoc[] = ['privacy', 'terms'];
const highlightIcons: Record<LegalDoc, (typeof ShieldIcon)[]> = {
  privacy: [ShieldIcon, GlobeIcon, LockIcon, TrashIcon],
  terms: [BookIcon, MicIcon, HeartIcon, HomeIcon],
};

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
      canonical: `${siteUrl[locale]}/${legalSlugs[locale][doc]}`,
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
  const site = await siteUrls();
  const icons = highlightIcons[doc];
  const otherLocale = locale === 'da' ? 'en' : 'da';

  return (
    <div className="text-lg leading-relaxed">
      <DocumentHeader locale={locale}>
        <div className={`${container} flex flex-col gap-3 pt-8 sm:pt-12`}>
          <h1 className="font-display text-[clamp(40px,5.2vw,76px)] leading-[1.03] font-bold tracking-[-0.03em]">
            {page.title}
          </h1>
          <p className="sv-muted text-base">{page.updated}</p>
        </div>
      </DocumentHeader>

      <main>
        <ul
          className={`${container} grid gap-x-10 gap-y-4 pt-12 pb-14 sm:grid-cols-2 sm:pt-16 sm:pb-20 lg:grid-cols-4`}
        >
          {t.legal.highlights[doc].map((label, i) => {
            const Icon = icons[i] ?? ShieldIcon;
            return (
              <li key={label} className="flex items-center gap-3 font-bold">
                <Icon className="size-7 flex-none" />
                {label}
              </li>
            );
          })}
        </ul>

        <div
          className={`${container} grid gap-x-16 pb-24 sm:pb-36 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]`}
        >
          <nav aria-label={page.title} className="max-lg:hidden">
            <ol className="sticky top-10 flex flex-col gap-2.5 text-base">
              {page.sections.map((section, i) => (
                <li key={section.heading}>
                  <a href={`#s${i + 1}`} className="sv-muted link-hover">
                    {section.heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="flex max-w-[68ch] flex-col gap-12">
            {page.sections.map((section, i) => (
              <section key={section.heading} id={`s${i + 1}`} className="scroll-mt-8">
                <h2 className="font-display text-[clamp(26px,2.4vw,34px)] leading-tight font-bold tracking-[-0.02em]">
                  {section.heading}
                </h2>
                {section.body.map((paragraph) => (
                  <p key={paragraph} className="sv-muted mt-3">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
            <div className="flex flex-col items-start gap-5 rounded-[28px] bg-base-200 p-8 sm:p-10">
              <p className="text-xl font-bold">{t.legal.question}</p>
              <a
                href={`${site[locale]}/${pageSlug.contact[locale]}`}
                className="btn btn-primary btn-lg h-14 px-8 font-bold"
              >
                {t.legal.write}
              </a>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative bg-primary pt-24 text-primary-content sm:pt-36">
        <WaveEdge position="top" />
        <SiteFooterBar
          locale={locale}
          otherLocaleHref={`${site[otherLocale]}/${legalSlugs[otherLocale][doc]}`}
        />
      </footer>
    </div>
  );
}
