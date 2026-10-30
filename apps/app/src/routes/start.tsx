import { useBooks } from '@storvify/api-client';
import { Navigate } from 'react-router';

// Første gang (ingen bøger) går brugeren til opret bog, ellers til biblioteket.
export function Start() {
  const { data: books, isPending, error } = useBooks();

  if (isPending) return <p className="text-stone-500">Henter bøger…</p>;
  if (error) return <p className="text-red-600">Kunne ikke hente bøger.</p>;
  return <Navigate to={books.length > 0 ? '/library' : '/books/create'} replace />;
}
