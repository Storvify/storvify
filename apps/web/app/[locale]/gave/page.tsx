import { LocaleSchema } from '@storvify/shared';
import { notFound } from 'next/navigation';
import { GiftPage, giftPageMetadata } from '@/components/gift-page';

// Gavesiden på dansk. Den samme side på det andet sprog ligger under /gift.
export const metadata = giftPageMetadata('da');

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if (LocaleSchema.parse((await params).locale) !== 'da') notFound();
  return <GiftPage locale="da" />;
}
