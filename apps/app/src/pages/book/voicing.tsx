import { queryKeys, useBook, useBookAudio } from '@storvify/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { FlowPage } from '../../components/book/flow';
import { BookOpenIcon, CheckIcon } from '../../components/icons';
import { useI18n } from '../../i18n/i18n';
import { bookPath } from '../../lib/stages';

// Bogen læses op (trinnet voicing, docs/STORY_FLOW.md): vores tur efter
// godkendelsen. Kapitlerne får et flueben, efterhånden som de er læst op, og
// teksten kan læses imens. Når alle er færdige, er bogen klar, og indgangen
// sender videre.
export function Voicing() {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const book = useBook(id);
  const audio = useBookAudio(id);
  const queryClient = useQueryClient();

  // useBookAudio stopper med at spørge, når intet kapitel venter. Er alle
  // læst op, hentes bogen igen, så trinnet skifter til ready.
  const allReady = audio.data?.chapters.every((chapter) => chapter.status === 'ready') ?? false;
  useEffect(() => {
    if (allReady) void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
  }, [allReady, id, queryClient]);

  if (book.isPending || audio.isPending) return null;
  if (book.error) return <Navigate to="/" replace />;
  if (book.data.progress.stage !== 'voicing' || audio.error) {
    return <Navigate to={bookPath(book.data)} replace />;
  }
  const delayed = audio.data.chapters.some((chapter) => chapter.status === 'failed');

  return (
    <FlowPage book={book.data}>
      <section className="sv-step-in mt-2 flex flex-1 flex-col" aria-live="polite">
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">
          {t(`voicing.title.${audio.data.voice}`)}
        </h1>
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed sv-muted lg:text-xl">
          {t(delayed ? 'voicing.delayed' : 'voicing.lead')}
        </p>
        <ol className="mt-8 flex max-w-2xl flex-col gap-2">
          {audio.data.chapters.map((chapter) => (
            <li
              key={chapter.chapterId}
              className="flex items-center justify-between gap-4 rounded-xl border border-base-300 bg-base-200 px-4 py-3 text-[17px]"
            >
              <span>
                {chapter.index + 1}. {chapter.title}
              </span>
              {chapter.status === 'ready' ? (
                <span className="flex items-center gap-1.5 text-sm font-medium">
                  <CheckIcon className="size-4" />
                  {t('voicing.chapter.ready')}
                </span>
              ) : (
                <span className="flex items-center gap-2 text-sm sv-muted">
                  {chapter.status === 'queued' && <span className="loading loading-dots loading-xs" />}
                  {t('voicing.chapter.waiting')}
                </span>
              )}
            </li>
          ))}
        </ol>
        <Link
          to={`${bookPath(book.data)}/review`}
          className="btn border-0 bg-base-200 hover:bg-base-300 btn-lg mt-8 self-start text-lg font-medium"
        >
          <BookOpenIcon className="size-5" />
          {t('voicing.read')}
        </Link>
      </section>
    </FlowPage>
  );
}
