import { LocaleSchema } from '@storvify/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ContactPage } from '@/components/contact-page';
import { subpageMetadata } from '@/components/subpage';
import { content } from '@/lib/content';

// Siden på dansk. Den samme side på det andet sprog har sin egen mappe (pageSlug).
export const metadata: Metadata = {
  ...subpageMetadata('da', 'contact', content.da.contactPage),
  robots: { index: false },
};

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if (LocaleSchema.parse((await params).locale) !== 'da') notFound();
  return <ContactPage locale="da" />;
}
