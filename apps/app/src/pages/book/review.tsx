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
import {
  FADE_ABOVE,
  FLOW_BUTTON,
  FLOW_WIDTH,
  FlowBackBar,
  FlowFooter,
  FlowPage,
} from '../../components/book/flow';
import { ReviewGuide, reviewGuideSeen } from '../../components/book/review-guide';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HelpIcon,
  LockIcon,
} from '../../components/icons';
import { useI18n } from '../../i18n/i18n';
import { bookPath } from '../../lib/stages';

// Gennemlæsningen (docs/BOOK_PIPELINE.md, "Gennemlæsning og lås"), designet
// "Læs og godkend": kapitlerne som kort med nummer, titel og sidetal, og
// "Godkend bogen" i bunden. Hvert kapitel godkendes med "Godkend og næste" på
// kapitlets side, og bogen kan først godkendes, når alle kapitler er det.
// Godkendelsen låser teksten, så den er klar til oplæsning. Hvilke kapitler
// der er godkendt, gemmes i browseren på enheden, ligesom mini-guiden, så det
// kræver ingen kolonne.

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
  const { t } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const chapters = useBookChapters(id);
  // Indtil brugeren selv åbner eller lukker den (guide er null), åbner den af
  // sig selv, hvis den ikke er set på denne enhed.
  const [guide, setGuide] = useState<boolean | null>(null);

  if (isPending || chapters.isPending) return null;
  if (error || chapters.error) return <Navigate to="/" replace />;
  // Før bogen er færdigskrevet, er der intet at læse: bogens indgang viser rejsen.
  if (chapters.data.status !== 'written') return <Navigate to={`/books/${id}`} replace />;

  return (
    <FlowPage
      book={book}
      title={t('review.title')}
      action={
        <button
          type="button"
          onClick={() => setGuide(true)}
          aria-label={t('reviewGuide.open')}
          title={t('reviewGuide.open')}
          className="btn border-0 bg-base-200 hover:bg-base-300 btn-circle -mr-1 sv-muted max-sm:size-10 sm:btn-sm"
        >
          <HelpIcon className="size-5" />
        </button>
      }
    >
      <ReviewList id={id} book={book} text={chapters.data} />
      {/* Første gang åbner guiden af sig selv, så man ved, at man skal læse
          og godkende hvert kapitel, før bogen kan godkendes. En låst bog har
          intet at godkende, så dér åbner den kun med ?-knappen. */}
      <ReviewGuide
        open={guide ?? (!chapters.data.locked && !reviewGuideSeen())}
        onClose={() => setGuide(false)}
      />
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
  const openRequest = chapters.some(isOpenRequest);
  const allRead = readCount === chapters.length;

  return (
    <>
      <section className="sv-step-in mt-2 flex flex-1 flex-col">
        {/* Sidens navn står i headeren, og ?-knappen forklarer siden. Øverst
            står, hvor langt man er nået. */}
        <h1 className="sr-only">{t('review.title')}</h1>
        <p className="text-[17px] leading-relaxed sv-muted">
          {t('review.meta', { chapters: chapters.length, pages })} · {readLabel}
        </p>
        <progress
          className="progress progress-primary mt-3 h-2.5 w-full"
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
          note={
            openRequest
              ? t('review.requestOpen')
              : allRead
                ? t('review.lockNote')
                : t('review.readFirst', { left: chapters.length - readCount })
          }
          error={approve.isError && <FormError>{t('review.approveError')}</FormError>}
        >
          <button
            type="button"
            onClick={() =>
              approve.mutate(undefined, { onSuccess: () => navigate(bookPath(book)) })
            }
            disabled={approve.isPending || openRequest || !allRead}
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

// Ét kapitel i ro: titlen, afsnittene og en fast bund med en tilbage-pil og
// "Godkend og næste" på samme linje. Kapitlet er godkendt, når brugeren
// trykker på knappen, ikke når siden åbnes. Er teksten låst, eller venter et
// ønske om en ændring, går knappen bare videre.
export function ReviewChapter() {
  const { id = '', number = '' } = useParams();
  const { t } = useI18n();
  const session = useOutletContext<Session>();
  const navigate = useNavigate();
  const { data: book, isPending, error } = useBook(id);
  const chapters = useBookChapters(id);
  const index = Number(number) - 1;
  const chapter = chapters.data?.chapters[index];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id, chapter]);

  if (isPending || chapters.isPending) return null;
  if (error || chapters.error) return <Navigate to="/" replace />;
  if (!chapter) return <Navigate to={`/books/${id}/review`} replace />;
  const total = chapters.data.chapters.length;
  // En færdig bog læses fra bogsiden, så vejen tilbage går dertil.
  const back =
    book.progress.stage === 'ready' ? `${bookPath(book)}/read` : `${bookPath(book)}/review`;
  const approving = !chapters.data.locked && !isOpenRequest(chapter);
  const last = index + 1 === total;
  const next = last ? back : `/books/${id}/review/${index + 2}`;
  const previous = index > 0 ? `/books/${id}/review/${index}` : back;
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
      <main className={`mx-auto flex w-full flex-1 flex-col px-4 pt-6 sm:px-8 lg:px-12 lg:pt-10 ${FLOW_WIDTH}`}>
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
        {/* Fast i bunden, så man altid kan komme videre: tilbage som et ikon
            til venstre og næste til højre, på samme linje. */}
        <nav
          aria-label={t('review.chapterNav')}
          className={`sticky bottom-0 -mx-4 mt-12 flex items-center gap-3 bg-base-100 ${FADE_ABOVE} px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:justify-between sm:px-8 lg:-mx-12 lg:px-12`}
        >
          <Link
            to={previous}
            aria-label={index > 0 ? t('review.previous') : t('review.toChapters')}
            title={index > 0 ? t('review.previous') : t('review.toChapters')}
            className="btn btn-circle btn-lg shrink-0 border-0 bg-base-200 hover:bg-base-300"
          >
            <ChevronLeftIcon className="size-6" />
          </Link>
          {approving ? (
            <button
              type="button"
              onClick={() => {
                markRead(id, chapter.index);
                navigate(next);
              }}
              className="btn btn-primary btn-lg flex-1 text-lg font-medium sm:flex-none sm:px-10"
            >
              {t(last ? 'review.approveBack' : 'review.approveNext')}
              <ChevronRightIcon className="size-5" />
            </button>
          ) : (
            <Link
              to={next}
              className="btn btn-primary btn-lg flex-1 text-lg font-medium sm:flex-none sm:px-10"
            >
              {t(last ? 'review.toChapters' : 'review.next')}
              <ChevronRightIcon className="size-5" />
            </Link>
          )}
        </nav>
      </main>
    </div>
  );
}

function isOpenRequest(chapter: BookChapters['chapters'][number]): boolean {
  return (
    !!chapter.request &&
    (OPEN_REQUEST_STATUSES as readonly string[]).includes(chapter.request.status)
  );
}
