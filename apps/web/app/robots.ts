import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { siteUrl } from '@/lib/content';
import { localeFromHost } from '@/lib/host-locale';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const locale = localeFromHost((await headers()).get('host') ?? '');
  return { rules: { userAgent: '*', allow: '/' }, sitemap: `${siteUrl[locale]}/sitemap.xml` };
}
