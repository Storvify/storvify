import { useBook } from '@storvify/api-client';
import { Link, Navigate, useParams } from 'react-router';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { currentStagePath } from '../../lib/stages';

// Indgangen til en bog: sender videre til siden for bogens aktuelle trin
// (lib/stages.ts). Kender appen ikke trinnet, er den ældre end api'en, og
// brugeren bedes opdatere.
export function BookEntry() {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const { data: book, isPending, error } = useBook(id);

  if (isPending) return <LoadingScreen />;
  if (error) return <Navigate to="/" replace />;
  const path = currentStagePath(book);
  if (path) return <Navigate to={path} replace />;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-4">
      <h1 className="sv-display text-[32px] leading-tight">{t('book.updateApp.title')}</h1>
      <p className="text-[17px] leading-relaxed sv-muted">{t('book.updateApp.lead')}</p>
      <Link to="/" className="btn btn-primary btn-lg mt-4 w-full text-lg font-medium">
        {t('nav.toLibrary')}
      </Link>
    </main>
  );
}
