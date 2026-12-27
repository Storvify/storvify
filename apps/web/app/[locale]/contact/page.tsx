import { LocaleSchema } from '@storvify/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ContactPage } from '@/components/contact-page';
import { subpageMetadata } from '@/components/subpage';
import { content } from '@/lib/content';

// Siden på engelsk. Den samme side på det andet sprog har sin egen mappe (pageSlug).
export const metadata: Metadata = {
  ...subpageMetadata('en', 'contact', content.en.contactPage),
  robots: { index: false },
};

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if (LocaleSchema.parse((await params).locale) !== 'en') notFound();
  return <ContactPage locale="en" />;
}
