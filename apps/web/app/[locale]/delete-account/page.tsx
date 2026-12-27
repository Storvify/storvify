import { LocaleSchema } from '@storvify/shared';
import { notFound } from 'next/navigation';
import { DeleteAccountPage } from '@/components/delete-account-page';
import { subpageMetadata } from '@/components/subpage';
import { content } from '@/lib/content';

// Siden på engelsk. Den samme side på det andet sprog har sin egen mappe (pageSlug).
export const metadata = subpageMetadata('en', 'deleteAccount', content.en.deleteAccountPage);

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if (LocaleSchema.parse((await params).locale) !== 'en') notFound();
  return <DeleteAccountPage locale="en" />;
}
