import { legalSlugs, type Locale } from '@storvify/shared';
import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { giftSlug, pageSlug, siteUrl } from '@/lib/content';
import { localeFromHost } from '@/lib/host-locale';

// Hvert domæne har sit eget sitemap med egne sider og henviser til den samme
// side på det andet sprog.
const pages: Record<Locale, string>[] = [
  { da: '', en: '' },
  giftSlug,
  ...Object.values(pageSlug),
  { da: legalSlugs.da.privacy, en: legalSlugs.en.privacy },
  { da: legalSlugs.da.terms, en: legalSlugs.en.terms },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const locale = localeFromHost((await headers()).get('host') ?? '');
  return pages.map((slug) => {
    const url = (l: Locale) => (slug[l] ? `${siteUrl[l]}/${slug[l]}` : siteUrl[l]);
    return { url: url(locale), alternates: { languages: { da: url('da'), en: url('en') } } };
  });
}
