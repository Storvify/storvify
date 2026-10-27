import { useBooks } from '@storvify/api-client';
import { Link } from 'react-router';

export function Library() {
  const { data: books, isPending, error } = useBooks();

  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold">Mit bibliotek</h1>
      {isPending && <p className="text-stone-500">Henter bøger…</p>}
      {error && <p className="text-red-600">Kunne ikke hente bøger.</p>}
      {books?.length === 0 && <p className="text-stone-500">Du har ingen bøger endnu.</p>}
      <ul className="grid gap-3">
        {books?.map((book) => (
          <li key={book.id} className="rounded-lg border border-stone-200 bg-white p-4">
            <Link to={`/books/${book.id}/read`} className="font-medium">
              {book.title}
            </Link>
            <span className="ml-2 text-sm text-stone-500">{book.status}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
