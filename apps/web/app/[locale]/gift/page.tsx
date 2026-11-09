import { LocaleSchema } from '@storvify/shared';
import { notFound } from 'next/navigation';
import { GiftPage, giftPageMetadata } from '@/components/gift-page';

// Gavesiden på engelsk. Den samme side på det andet sprog ligger under /gave.
export const metadata = giftPageMetadata('en');

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if (LocaleSchema.parse((await params).locale) !== 'en') notFound();
  return <GiftPage locale="en" />;
}
