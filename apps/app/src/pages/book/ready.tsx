import { useBook, useBookChapters } from '@storvify/api-client';
import { pageCount } from '@storvify/shared';
import type { User } from '@supabase/supabase-js';
import { Link, Navigate, useParams } from 'react-router';
import { BookOpenIcon } from '../../components/icons';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/use-session';
import { useDisplayName } from '../../lib/user';

// Bogen er klar (designet "Bogen er klar", D15): omslaget, titlen og vejen ind
// i bogen. Afspilleren, gaven og delingen fra designet kommer, når lyd og
// gaver er bygget. Siden ligger i appens ramme med header, som designet.
export function Ready() {
  const { id = '' } = useParams();
  const session = useSession();
  if (!session) return null;
  return <ReadyPage id={id} user={session.user} />;
}

function ReadyPage({ id, user }: { id: string; user: User }) {
  const { t } = useI18n();
  const name = useDisplayName(user);
  const { data: book, isPending, error } = useBook(id);
  const chapters = useBookChapters(id);

  if (isPending || chapters.isPending) return null;
  if (error || chapters.error) return <Navigate to="/" replace />;
  // Før bogen er klar, sender indgangen til det rigtige trin.
  if (book.progress.stage !== 'ready') return <Navigate to={`/books/${id}`} replace />;

  const pages = chapters.data.chapters.reduce(
    (sum, chapter) => sum + pageCount(chapter.wordCount),
    0,
  );

  return (
    <section className="flex flex-col items-center gap-8 py-2 md:flex-row md:justify-center md:gap-16 md:py-10">
      {/* Omslaget er en tegning som på bogreolen, så titlen følger ikke tekststørrelsen. */}
      <div
        aria-hidden
        className="flex h-[290px] w-[220px] shrink-0 flex-col rounded-[6px_18px_18px_6px] border-l-[7px] border-black/35 bg-primary px-6 py-7 text-primary-content md:h-[400px] md:w-[300px] md:px-8 md:py-9"
      >
        {name && (
          <span className="sv-eyebrow text-[12px] md:text-[13px]">
            {t('ready.by', { name: name.split(/\s+/)[0] ?? name })}
          </span>
        )}
        <span className="sv-display mt-3.5 text-[30px] leading-[1.1] tracking-normal md:text-[40px]">
          {book.title}
        </span>
        <span className="mt-auto flex gap-1.5">
          <span className="size-2 rounded-full bg-secondary" />
          <span className="size-2 rounded-full bg-primary-content" />
        </span>
      </div>

      <div className="flex w-full max-w-xl flex-col items-start">
        <p className="sv-eyebrow">{t('ready.eyebrow')}</p>
        <h1 className="sv-display mt-2.5 text-34 leading-tight md:text-5xl">{book.title}</h1>
        <p className="mt-2.5 text-lg sv-muted">
          {t('ready.meta', { chapters: chapters.data.chapters.length, pages })}
        </p>
        <Link
          to={`/books/${id}/review`}
          className="btn btn-primary btn-lg mt-7 w-full text-lg font-medium md:w-auto md:px-8"
        >
          <BookOpenIcon className="size-5" />
          {t('book.reader')}
        </Link>
      </div>
    </section>
  );
}
