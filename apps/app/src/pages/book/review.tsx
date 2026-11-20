import { useApproveChapters, useBook, useBookChapters } from '@storvify/api-client';
import {
  OPEN_REQUEST_STATUSES,
  pageCount,
  type Book,
  type BookChapters,
} from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useOutletContext, useParams } from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { ChapterRequestPanel } from '../../components/book/chapter-request';
import { FLOW_BUTTON, FLOW_WIDTH, FlowBackBar, FlowFooter, FlowPage } from '../../components/book/flow';
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, LockIcon } from '../../components/icons';
import { useI18n } from '../../i18n/i18n';
import { bookPath } from '../../lib/stages';

// Gennemlæsningen (docs/BOOK_PIPELINE.md, "Gennemlæsning og lås"), designet
// "Læs og godkend": kapitlerne som kort med nummer, titel og sidetal, og
// "Godkend bogen" i bunden. Godkendelsen låser teksten, så den er klar til
// oplæsning. Hvilke kapitler der er læst, gemmes i browseren på enheden,
// ligesom mini-guiden, så det kræver ingen kolonne.

const readKey = (bookId: string) => `storvify.read.${bookId}`;

function readChapters(bookId: string): number[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(readKey(bookId)) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

function markRead(bookId: string, index: number) {
  try {
    const read = new Set(readChapters(bookId));
    read.add(index);
    localStorage.setItem(readKey(bookId), JSON.stringify([...read]));
  } catch {
    // Lageret kan være spærret (privat vindue). Så huskes det ikke.
  }
}

export function Review() {
  const { id = '' } = useParams();
  const { data: book, isPending, error } = useBook(id);
  const chapters = useBookChapters(id);

  if (isPending || chapters.isPending) return null;
  if (error || chapters.error) return <Navigate to="/" replace />;
  // Før bogen er færdigskrevet, er der intet at læse: bogens indgang viser rejsen.
  if (chapters.data.status !== 'written') return <Navigate to={`/books/${id}`} replace />;

  return (
    <FlowPage book={book}>
      <ReviewList id={id} book={book} text={chapters.data} />
    </FlowPage>
  );
}

function ReviewList({ id, book, text }: { id: string; book: Book; text: BookChapters }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const approve = useApproveChapters(id);
  const [read] = useState(() => new Set(readChapters(id)));
  const { chapters, locked } = text;
  const readCount = chapters.filter((chapter) => read.has(chapter.index)).length;
  const pages = chapters.reduce((sum, chapter) => sum + pageCount(chapter.wordCount), 0);
  const readLabel = t('review.readCount', { read: readCount, total: chapters.length });
  // Et ønske, der er i gang eller venter på Behold/Fortryd, skal afgøres før låsen.
  const openRequest = chapters.some(
    (chapter) =>
      chapter.request &&
      (OPEN_REQUEST_STATUSES as readonly string[]).includes(chapter.request.status),
  );

  return (
    <>
      <section className="sv-step-in mt-2 flex flex-1 flex-col">
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">{t('review.title')}</h1>
        <p className="mt-3 text-[17px] leading-relaxed sv-muted lg:text-xl">
          {t('review.meta', { chapters: chapters.length, pages })} · {readLabel}
        </p>
        <progress
          className="progress mt-4 w-full max-w-md"
          value={readCount}
          max={chapters.length}
          aria-label={readLabel}
        />
        {locked && (
          <p className="mt-5 flex items-start gap-3 text-[17px] leading-relaxed sv-muted">
            <LockIcon className="mt-1 size-5 shrink-0" />
            {t('review.locked')}
          </p>
        )}

        <ul className="mt-8 grid gap-3 md:grid-cols-2 lg:mt-10 xl:grid-cols-3">
          {chapters.map((chapter) => {
            const isRead = read.has(chapter.index);
            return (
              <li key={chapter.index}>
                <Link
                  to={`/books/${id}/review/${chapter.index + 1}`}
                  className={`flex min-h-20 items-center gap-3.5 rounded-3xl border border-base-300 px-5 py-4 hover:bg-base-200 focus-visible:bg-base-200 ${
                    isRead ? 'bg-base-200' : 'bg-base-100'
                  }`}
                >
                  <span className="sv-display w-7 shrink-0 text-[22px] leading-none">
                    {chapter.index + 1}
                  </span>
                  <span className="flex flex-1 flex-col gap-0.5">
                    <span className="text-[17px] font-bold leading-snug">{chapter.title}</span>
                    <span className="text-sm sv-muted">
                      {t(
                        pageCount(chapter.wordCount) === 1
                          ? 'review.pages.one'
                          : 'review.pages.other',
                        { count: pageCount(chapter.wordCount) },
                      )}
                    </span>
                  </span>
                  {isRead ? (
                    <span className="flex shrink-0 items-center gap-1 text-sm">
                      <CheckIcon className="size-4" />
                      {t('review.read')}
                    </span>
                  ) : (
                    <span className="shrink-0 text-[15px] font-medium">{t('review.open')}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {!locked && (
        <FlowFooter
          note={t(openRequest ? 'review.requestOpen' : 'review.lockNote')}
          error={approve.isError && <FormError>{t('review.approveError')}</FormError>}
        >
          <button
            type="button"
            onClick={() =>
              approve.mutate(undefined, { onSuccess: () => navigate(bookPath(book)) })
            }
            disabled={approve.isPending || openRequest}
            className={FLOW_BUTTON}
          >
            {approve.isPending && <span className="loading loading-spinner loading-sm" />}
            {t('review.approve')}
          </button>
        </FlowFooter>
      )}
    </>
  );
}

// Ét kapitel i ro: titlen, afsnittene og vejen til forrige og næste kapitel.
// Kapitlet er læst, når siden åbnes.
export function ReviewChapter() {
  const { id = '', number = '' } = useParams();
  const { t } = useI18n();
  const session = useOutletContext<Session>();
  const { data: book, isPending, error } = useBook(id);
  const chapters = useBookChapters(id);
  const index = Number(number) - 1;
  const chapter = chapters.data?.chapters[index];

  useEffect(() => {
    if (chapter) markRead(id, chapter.index);
    window.scrollTo(0, 0);
  }, [id, chapter]);

  if (isPending || chapters.isPending) return null;
  if (error || chapters.error) return <Navigate to="/" replace />;
  if (!chapter) return <Navigate to={`/books/${id}/review`} replace />;
  const total = chapters.data.chapters.length;
  // En færdig bog læses fra bogsiden, så vejen tilbage går dertil.
  const back =
    book.progress.stage === 'ready' ? `${bookPath(book)}/read` : `${bookPath(book)}/review`;
  const proposal = new Map(
    chapter.request?.status === 'proposed'
      ? chapter.request.paragraphs.map((p) => [p.id, p.text])
      : [],
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <FlowBackBar
        to={back}
        label={t('review.toChapters')}
        width={FLOW_WIDTH}
      />
      <main className={`mx-auto flex w-full flex-1 flex-col px-4 pt-6 pb-16 sm:px-8 lg:px-12 lg:pt-10 ${FLOW_WIDTH}`}>
        <p className="sv-eyebrow">{t('review.chapter', { current: index + 1, total })}</p>
        <h1 className="sv-display mt-1.5 text-[32px] leading-tight lg:text-5xl">{chapter.title}</h1>
        {/* Teksten holder en læsevenlig linjelængde inde i den fælles bredde. */}
        <div className="mt-8 flex max-w-3xl flex-col gap-5 text-[19px] leading-[1.7] lg:text-[21px]">
          {chapter.paragraphs.map((paragraph) => {
            // Et forslag vises i teksten, fremhævet, til brugeren beholder eller fortryder det.
            const proposed = proposal.get(paragraph.id);
            return proposed === undefined ? (
              <p key={paragraph.id}>{paragraph.text}</p>
            ) : (
              <p
                key={paragraph.id}
                className="-mx-3 rounded-2xl border-l-4 border-primary bg-base-200 px-3 py-2"
              >
                <span className="sr-only">{t('request.changed')} </span>
                {proposed}
              </p>
            );
          })}
        </div>
        {!chapters.data.locked && (
          <ChapterRequestPanel
            bookId={id}
            index={chapter.index}
            request={chapter.request}
            draftKey={{
              userId: session.user.id,
              bookId: book.id,
              topicKey: `chapter-request-${chapter.index}`,
            }}
          />
        )}
        <nav
          aria-label={t('review.chapterNav')}
          className="mt-12 flex flex-col gap-3 border-t border-base-300 pt-6 sm:flex-row sm:justify-between"
        >
          {index > 0 ? (
            <Link
              to={`/books/${id}/review/${index}`}
              className="btn btn-lg btn-ghost border-base-300 text-lg font-medium"
            >
              <ChevronLeftIcon className="size-5" />
              {t('review.previous')}
            </Link>
          ) : (
            <span />
          )}
          {index + 1 < total ? (
            <Link
              to={`/books/${id}/review/${index + 2}`}
              className="btn btn-primary btn-lg text-lg font-medium"
            >
              {t('review.next')}
              <ChevronRightIcon className="size-5" />
            </Link>
          ) : (
            <Link to={back} className="btn btn-primary btn-lg text-lg font-medium">
              {t('review.toChapters')}
            </Link>
          )}
        </nav>
      </main>
    </div>
  );
}
