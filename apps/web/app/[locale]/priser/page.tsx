import { LocaleSchema } from '@storvify/shared';
import { notFound } from 'next/navigation';
import { PricePage } from '@/components/price-page';
import { subpageMetadata } from '@/components/subpage';
import { content } from '@/lib/content';

// Siden på dansk. Den samme side på det andet sprog har sin egen mappe (pageSlug).
export const metadata = subpageMetadata('da', 'price', content.da.pricePage);

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if (LocaleSchema.parse((await params).locale) !== 'da') notFound();
  return <PricePage locale="da" />;
}
