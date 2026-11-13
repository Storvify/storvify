import { LocaleSchema } from '@storvify/shared';
import { notFound } from 'next/navigation';
import { HowPage } from '@/components/how-page';
import { subpageMetadata } from '@/components/subpage';
import { content } from '@/lib/content';

// Siden på dansk. Den samme side på det andet sprog har sin egen mappe (pageSlug).
export const metadata = subpageMetadata('da', 'how', content.da.howPage);

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if (LocaleSchema.parse((await params).locale) !== 'da') notFound();
  return <HowPage locale="da" />;
}
