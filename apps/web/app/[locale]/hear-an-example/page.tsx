import { LocaleSchema } from '@storvify/shared';
import { notFound } from 'next/navigation';
import { ListenPage } from '@/components/listen-page';
import { subpageMetadata } from '@/components/subpage';
import { content } from '@/lib/content';

// Siden på engelsk. Den samme side på det andet sprog har sin egen mappe (pageSlug).
export const metadata = subpageMetadata('en', 'listen', content.en.listenPage);

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if (LocaleSchema.parse((await params).locale) !== 'en') notFound();
  return <ListenPage locale="en" />;
}
