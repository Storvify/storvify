import { useBook, useBookAudio, useBookChapters } from '@storvify/api-client';
import { formatDuration, ownsBook, pageCount, readByText, readerPages, sharedByText } from '@storvify/shared';
import type { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router';
import { AudioLinesIcon, BookOpenIcon, ChevronRightIcon, PlayIcon, UserPlusIcon, UsersIcon } from '../../components/icons';
import { ShareBookDialog } from '../../components/book/share-book-dialog';
import { FitTitle } from '../../components/book/fit-title';
import { SoundWave } from '../../components/player/active-player';
import { usePlayer } from '../../components/player/player-context';
import { useI18n } from '../../i18n/i18n';
import { Spaced } from '../../components/ui/spaced';
import { useSession } from '../../lib/use-session';
import { useDisplayName } from '../../lib/user';
import { bookPath } from '../../lib/paths';
import { readerPlace } from '../../lib/reader-place';

// Bogsiden (canvasset "Lydbogsafspiller", docs/superpowers/plans/2026-11-15-bogafspiller.md,
// fase 1 og 2): her lander et tryk på en færdig bog i biblioteket. Omslag,
// titel og kapitler. Har bogen lyd, er lytning det første valg, og et kapitel
// afspilles med et tryk. Uden lyd åbner kapitlerne læseren (pages/book/reader.tsx).
export function BookHome() {
  const { id = '' } = useParams();
  const session = useSession();
  if (!session) return null;
  return <BookHomePage id={id} user={session.user} />;
}

function BookHomePage({ id, user }: { id: string; user: User }) {
  const { t } = useI18n();
  const name = useDisplayName(user);
  const { data: book, isPending, error } = useBook(id);
  const chapters = useBookChapters(id);
  const audio = useBookAudio(id);
  const player = usePlayer();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  // Kapitlerne, der er læst op og kan afspilles.
  const playable = new Map(
    (audio.data?.chapters ?? []).filter((c) => c.status === 'ready').map((c) => [c.index, c]),
  );
  const first = [...playable.keys()].sort((a, b) => a - b)[0];
  const here = player.bookId === id;
  const { start } = player;
  const [sharing, setSharing] = useState(false);

  // Lyt-knappen på bogkortet i biblioteket åbner afspilleren (?play=1).
  const autoplay = params.has('play') && first !== undefined;
  // "Kapitler" i afspilleren fører hertil med #kapitler: rul ned til listen,
  // når den er vist, og når arket er gledet ned.
  const listShown = chapters.data !== undefined;
  const toChapters = location.hash === '#kapitler';
  useEffect(() => {
    if (!toChapters || !listShown) return;
    const timer = window.setTimeout(() => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.getElementById('kapitler')?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [toChapters, listShown, location.key]);

  useEffect(() => {
    if (!autoplay) return;
    start(id, first!);
    setParams({}, { replace: true });
  }, [autoplay, first, id, start, setParams]);

  if (isPending || chapters.isPending) return null;
  if (error || chapters.error) return <Navigate to="/" replace />;
  // Før bogen er klar, sender indgangen til det rigtige trin.
  if (book.progress.stage !== 'ready') return <Navigate to={bookPath(id)} replace />;

  // Fortælleren på omslaget: en selv eller den, der har delt bogen.
  const narrator = book.role === 'creator' ? name : book.sharedBy;
  const shared = sharedByText(book, t);
  const list = chapters.data.chapters;
  const pages = list.reduce((sum, chapter) => sum + pageCount(chapter.wordCount), 0);
  // Læseren åbner på kapitlets første side, og "Læs" der, hvor man slap.
  const sheets = readerPages(list);
  const chapterPath = (index: number) =>
    bookPath(book, 'read', sheets.findIndex((page) => page.chapterIndex === index) + 1);
  const place = readerPlace(book.id);
  const resumePath = bookPath(book, 'read', Math.max(0, sheets.findIndex((page) => place !== null && page.paragraphIds.includes(place))) + 1);
  const listen = () => start(id, here ? player.chapterIndex : first!);

  return (
    <div className="flex flex-col gap-8 md:gap-10">
      {/* Bogen ligger på en flade som på bogreolen, så omslaget står frem i mørk visning. */}
      <section className="flex flex-col items-center gap-6 rounded-box bg-base-200 px-4 py-6 md:flex-row md:gap-12 md:p-10">
        {/* Omslaget er en tegning som på bogreolen, så titlen følger ikke tekststørrelsen. */}
        <div
          aria-hidden
          className={`flex h-[244px] w-[180px] shrink-0 flex-col rounded-[6px_16px_16px_6px] border-l-[7px] sv-cover-${book.coverColor} px-5 py-6 shadow-(--sv-shadow-menu) dark:ring-1 dark:ring-base-content/10 md:h-[352px] md:w-[264px] md:rounded-[6px_24px_24px_6px] md:px-7 md:py-8`}
        >
          {narrator && (
            <span className="sv-eyebrow text-[12px] md:text-[13px]">
              {t('ready.by', { name: narrator.split(/\s+/)[0] ?? narrator })}
            </span>
          )}
          <FitTitle
            title={book.title}
            className="sv-display mt-3 text-[24px] leading-[1.15] tracking-normal md:mt-3.5 md:text-[32px]"
          />
          <span className="mt-auto flex gap-1.5">
            <span className="size-2 rounded-full bg-(--sv-dot-1) md:size-2.5" />
            <span className="size-2 rounded-full bg-(--sv-dot-2) md:size-2.5" />
          </span>
        </div>

        <div className="flex w-full min-w-0 flex-col gap-6 md:flex-1">
          <div className="flex flex-col items-center gap-2 text-center md:items-start md:gap-3 md:text-left">
            {shared ? (
              <span className="flex max-w-full items-center gap-2 rounded-selector bg-base-100 px-3 py-1.5 text-15 font-medium">
                <UsersIcon className="size-4 shrink-0" />
                <span className="truncate">{shared}</span>
              </span>
            ) : (
              <p className="sv-eyebrow hidden md:block">{t('ready.eyebrow')}</p>
            )}
            <FitTitle as="h1" title={book.title} className="sv-display text-[30px] leading-tight md:text-[52px] md:leading-[1.1]" />
            <p className="text-15 sv-muted md:text-17">
              <Spaced>
                {t(list.length === 1 ? 'library.chapterCount.one' : 'library.chapterCount.other', {
                  count: list.length,
                })}
                {book.audioSeconds > 0
                  ? t('ready.audiobook', { duration: formatDuration(book.audioSeconds, t) })
                  : t(pages === 1 ? 'review.pages.one' : 'review.pages.other', { count: pages })}
              </Spaced>
            </p>
            {audio.data && first !== undefined && (
              <span className="sv-muted flex items-center gap-2 text-15 md:text-17">
                <AudioLinesIcon className="size-4 shrink-0" />
                {readByText(audio.data.voice, book, t)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {first !== undefined ? (
              <>
                <button
                  type="button"
                  onClick={listen}
                  className="btn btn-primary h-auto min-h-[52px] basis-full text-17 font-bold md:min-h-14 md:flex-none md:px-7"
                >
                  <PlayIcon className="size-5" />
                  {t('book.player')}
                </button>
                <Link
                  to={here ? chapterPath(player.chapterIndex) : resumePath}
                  className="btn border-0 h-auto min-h-[52px] flex-1 bg-primary/10 text-17 font-medium text-primary md:min-h-14 md:flex-none md:px-6 hover:bg-primary/15"
                >
                  <BookOpenIcon className="size-5" />
                  {t('book.readChapter')}
                </Link>
              </>
            ) : (
              <Link
                to={resumePath}
                className="btn btn-primary h-auto min-h-[52px] flex-1 text-17 font-bold md:min-h-14 md:flex-none md:px-7"
              >
                <BookOpenIcon className="size-5" />
                {t('book.reader')}
              </Link>
            )}
            {/* Kun ejeren deler bogen (docs/DOMAIN.md, "Adgang til en bog"). */}
            {ownsBook(book) && (
              <button
                type="button"
                onClick={() => setSharing(true)}
                className="btn border-0 h-auto min-h-[52px] flex-1 bg-primary/10 text-17 font-medium text-primary md:min-h-14 md:flex-none md:px-6 hover:bg-primary/15"
              >
                <UserPlusIcon className="size-5" />
                {t('books.menu.share')}
              </button>
            )}
          </div>
          {sharing && <ShareBookDialog id={id} title={book.title} onClose={() => setSharing(false)} />}
        </div>
      </section>

      <nav aria-labelledby="kapitler" className="flex flex-col gap-4">
        <h2 id="kapitler" className="sv-display scroll-mt-24 text-[22px] md:scroll-mt-28 md:text-[26px]">
          {t('review.chapterNav')}
        </h2>
        <ul className="grid gap-2 md:gap-3 lg:grid-cols-2">
          {list.map((chapter) => {
            const count = pageCount(chapter.wordCount);
            const now = here && player.chapterIndex === chapter.index;
            const row = `flex min-h-16 w-full items-center gap-3.5 rounded-2xl px-4 py-2 text-left hover:bg-base-300 md:gap-4 md:px-5 ${now ? 'bg-base-300' : 'bg-base-200'}`;
            const content = (
              <>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-base-100 text-sm font-bold text-base-content">
                  {chapter.index + 1}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-17 font-medium leading-snug [overflow-wrap:anywhere]">{chapter.title}</span>
                  <span className="text-sm sv-muted">
                    {now ? t('player.nowPlaying') : t(count === 1 ? 'review.pages.one' : 'review.pages.other', { count })}
                  </span>
                </span>
              </>
            );
            return (
              <li key={chapter.index}>
                {/* Et kapitel med lyd afspilles; uden lyd åbner det læseren. */}
                {playable.has(chapter.index) ? (
                  <button type="button" onClick={() => start(id, chapter.index)} className={row}>
                    {content}
                    {/* Det kapitel, der er i gang, viser lydbølgen i stedet for afspil. */}
                    {now ? (
                      <SoundWave playing={player.playing} className="h-5 shrink-0" />
                    ) : (
                      <PlayIcon className="size-5 shrink-0" />
                    )}
                  </button>
                ) : (
                  <Link to={chapterPath(chapter.index)} className={row}>
                    {content}
                    <ChevronRightIcon className="size-5 shrink-0" />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
