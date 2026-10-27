import { SharedBookSchema, type SharedBook } from '@storvify/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';

// Server-renderet (ikke SSG), så link-previews altid viser den aktuelle bog.
export const dynamic = 'force-dynamic';

const getSharedBook = cache(async (slug: string): Promise<SharedBook | null> => {
  const res = await fetch(`${apiUrl}/shared/${encodeURIComponent(slug)}`, {
    cache: 'no-store',
  }).catch(() => null);
  if (!res?.ok) return null;
  return SharedBookSchema.parse(await res.json());
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const book = await getSharedBook((await params).slug);
  if (!book) return { title: 'Storvify' };
  return {
    title: `${book.title} · Storvify`,
    description: book.excerpt ?? undefined,
    openGraph: {
      title: book.title,
      description: book.excerpt ?? undefined,
      images: book.coverUrl ? [book.coverUrl] : undefined,
      type: 'book',
    },
  };
}

export default async function SharedBookPage({ params }: { params: Promise<{ slug: string }> }) {
  const book = await getSharedBook((await params).slug);
  if (!book) notFound();

  return (
    <main lang={book.locale} className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-3xl font-semibold">{book.title}</h1>
      {book.excerpt && <p className="mt-4 text-stone-600">{book.excerpt}</p>}
    </main>
  );
}
