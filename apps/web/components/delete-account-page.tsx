import type { Locale } from '@storvify/shared';
import { DocumentHeader } from '@/components/document-header';
import { SiteFooterBar } from '@/components/site-footer';
import { WaveEdge } from '@/components/wave-edge';
import { appLinks, siteUrls } from '@/lib/app-url';
import { content, pageSlug } from '@/lib/content';
import { container } from '@/lib/layout';

// Sådan sletter man sin konto: storvify.dk/slet-konto og
// storvify.com/delete-account. Google Play kræver en offentlig side om det
// (Data safety). Opbygget som privatliv og vilkår ([doc]/page.tsx).

const heading =
  'font-display text-[clamp(26px,2.4vw,34px)] leading-tight font-bold tracking-[-0.02em]';

export async function DeleteAccountPage({ locale }: { locale: Locale }) {
  const t = content[locale];
  const p = t.deleteAccountPage;
  const site = await siteUrls();
  const { account } = await appLinks(locale);
  const otherLocale = locale === 'da' ? 'en' : 'da';

  return (
    <div className="text-lg leading-relaxed">
      <DocumentHeader locale={locale}>
        <div className={`${container} pt-8 sm:pt-12`}>
          <h1 className="font-display text-[clamp(40px,5.2vw,76px)] leading-[1.03] font-bold tracking-[-0.03em] text-balance">
            {p.heading}
          </h1>
        </div>
      </DocumentHeader>

      <main className={`${container} pt-12 pb-24 sm:pt-16 sm:pb-36`}>
        <div className="flex max-w-[68ch] flex-col gap-12">
          <section>
            <h2 className={heading}>{p.steps.heading}</h2>
            <ol className="mt-4 flex list-decimal flex-col gap-2 pl-6 marker:font-bold">
              {p.steps.items.map((item) => (
                <li key={item} className="pl-2">
                  {item}
                </li>
              ))}
            </ol>
            <a href={account} className="btn btn-primary btn-lg mt-8 px-8 font-bold max-sm:w-full">
              {p.steps.cta}
            </a>
          </section>

          <section>
            <h2 className={heading}>{p.undo.heading}</h2>
            <p className="sv-muted mt-3">{p.undo.body}</p>
          </section>

          <section>
            <h2 className={heading}>{p.deleted.heading}</h2>
            <ul className="mt-4 flex list-disc flex-col gap-2 pl-6">
              {p.deleted.items.map((item) => (
                <li key={item} className="pl-2">
                  {item}
                </li>
              ))}
            </ul>
            <p className="sv-muted mt-4">{p.deleted.note}</p>
          </section>

          <section>
            <h2 className={heading}>{p.kept.heading}</h2>
            {p.kept.items.map((item) => (
              <div key={item.heading} className="mt-4">
                <h3 className="font-bold">{item.heading}</h3>
                <p className="sv-muted mt-1">{item.body}</p>
              </div>
            ))}
          </section>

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
      </main>

      <footer className="relative bg-primary pt-24 text-primary-content sm:pt-36">
        <WaveEdge position="top" />
        <SiteFooterBar
          locale={locale}
          otherLocaleHref={`${site[otherLocale]}/${pageSlug.deleteAccount[otherLocale]}`}
        />
      </footer>
    </div>
  );
}
