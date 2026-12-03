import { LocaleSchema, type Locale } from '@storvify/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { ENV } from 'varlock/env';
import { signedInScript } from '@/components/account-link';
import { Analytics } from '@/components/analytics';
import { SkipLink } from '@/components/skip-link';
import { content, siteUrl } from '@/lib/content';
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
    // Scriptet sætter data-signed-in på <html> før React hydrerer.
    // Roden er bordeaux, så det man ser, når siden trækkes forbi toppen eller
    // bunden, passer til toplinjen og footeren. Selve siden (body) er creme.
    <html
      lang={parsed.data}
      suppressHydrationWarning
      style={{ background: 'var(--color-primary)' }}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: signedInScript }} />
      </head>
      <body className="min-h-screen bg-[#fcf6ea] text-stone-900 antialiased">
        <SkipLink label={content[parsed.data].nav.skip} />
        {children}
        <Analytics apiKey={ENV.POSTHOG_KEY} host={ENV.POSTHOG_HOST} />
      </body>
    </html>
  );
}
