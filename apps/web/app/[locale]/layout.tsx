import { legalSlugs, LocaleSchema, type Locale } from '@storvify/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { ENV } from 'varlock/env';
import { signedInScript } from '@/components/account-link';
import { Analytics } from '@/components/analytics';
import { MetaPixel } from '@/components/meta-pixel';
import { RedeemDialog } from '@/components/redeem-dialog';
import { SkipLink } from '@/components/skip-link';
import { appUrl } from '@/lib/app-url';
import { cookiePromptScript } from '@/lib/cookie-prompt';
import { content, redeemHash, siteUrl } from '@/lib/content';
import '../globals.css';

export const dynamicParams = false;

export function generateStaticParams(): { locale: Locale }[] {
  return LocaleSchema.options.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = LocaleSchema.parse((await params).locale);
  const t = content[locale];
  return {
    title: t.title,
    description: t.description,
    metadataBase: new URL(siteUrl[locale]),
    alternates: { languages: { da: siteUrl.da, en: siteUrl.en } },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const parsed = LocaleSchema.safeParse((await params).locale);
  if (!parsed.success) notFound();

  return (
    // Scripterne sætter data-signed-in og data-cookie-prompt på <html> før React hydrerer.
    // Roden er bordeaux, så det man ser, når siden trækkes forbi toppen eller
    // bunden, passer til toplinjen og footeren. Selve siden (body) er creme.
    <html
      lang={parsed.data}
      suppressHydrationWarning
      style={{ background: 'var(--color-primary)' }}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: signedInScript }} />
        {ENV.META_PIXEL_ID && <script dangerouslySetInnerHTML={{ __html: cookiePromptScript }} />}
      </head>
      <body className="min-h-screen bg-base-100 text-base-content antialiased">
        <SkipLink label={content[parsed.data].nav.skip} />
        {children}
        {/* Indløs gavekort: åbner fra #indlos på alle sider. */}
        <RedeemDialog
          locale={parsed.data}
          hash={redeemHash[parsed.data]}
          apiUrl={ENV.API_URL}
          appUrl={await appUrl()}
          text={content[parsed.data].redeem}
          cardText={content[parsed.data].giftPage.card}
        />
        <Analytics apiKey={ENV.POSTHOG_KEY} host={ENV.POSTHOG_HOST} />
        {/* Meta Pixel kun efter et ja til markedsføringscookies, og kun når pixlen er oprettet. */}
        {ENV.META_PIXEL_ID && (
          <MetaPixel
            pixelId={ENV.META_PIXEL_ID}
            apiUrl={ENV.API_URL}
            appUrl={await appUrl()}
            privacyHref={`${siteUrl[parsed.data]}/${legalSlugs[parsed.data].privacy}`}
            text={content[parsed.data].cookies}
          />
        )}
      </body>
    </html>
  );
}
