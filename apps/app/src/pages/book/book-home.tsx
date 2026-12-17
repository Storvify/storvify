import { useBook, useBookAudio, useBookChapters } from '@storvify/api-client';
import { formatDuration, pageCount, readerPages } from '@storvify/shared';
import type { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router';
import { AudioLinesIcon, BookOpenIcon, ChevronRightIcon, PlayIcon, UserPlusIcon } from '../../components/icons';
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
    <div className="flex flex-col gap-5 md:gap-10">
      <section className="flex flex-col items-center gap-6 md:flex-row md:items-start md:gap-14">
        {/* Omslaget er en tegning som på bogreolen, så titlen følger ikke tekststørrelsen. */}
        <div
          aria-hidden
          className={`flex h-[244px] w-[180px] shrink-0 flex-col rounded-[6px_16px_16px_6px] border-l-[7px] sv-cover-${book.coverColor} px-5 py-6 md:h-[400px] md:w-[300px] md:rounded-[6px_24px_24px_6px] md:px-8 md:py-9`}
        >
          {name && (
            <span className="sv-eyebrow text-[12px] md:text-[13px]">
              {t('ready.by', { name: name.split(/\s+/)[0] ?? name })}
            </span>
          )}
          <FitTitle
            title={book.title}
            className="sv-display mt-3 text-[24px] leading-[1.15] tracking-normal md:mt-3.5 md:text-[36px]"
          />
          <span className="mt-auto flex gap-1.5">
            <span className="size-2 rounded-full bg-(--sv-dot-1) md:size-2.5" />
            <span className="size-2 rounded-full bg-(--sv-dot-2) md:size-2.5" />
          </span>
        </div>

        <div className="flex w-full min-w-0 flex-col gap-6 md:flex-1">
          <div className="flex flex-col items-center gap-2 text-center md:items-start md:gap-3 md:text-left">
            <p className="sv-eyebrow hidden md:block">{t('ready.eyebrow')}</p>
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
              <span className="flex items-center gap-1.5 rounded-selector bg-accent px-3 py-1.5 text-sm font-medium text-accent-content">
                <AudioLinesIcon className="size-4" />
                {audio.data.voice === 'own'
                  ? t('player.ownVoice')
                  : t('player.stockVoice', { name: t(`sample.voices.${audio.data.voice}`) })}
              </span>
            )}
          </div>

          <div className="flex gap-3">
            {first !== undefined ? (
              <>
                <button
                  type="button"
                  onClick={listen}
                  className="btn btn-primary h-auto min-h-[52px] flex-[2] text-17 font-bold md:min-h-14 md:flex-none md:px-7"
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
            {/* Kun skaberen deler bogen (docs/DOMAIN.md, "Adgang til en bog"). Kun ikonet på smalle skærme. */}
            {book.role === 'creator' && (
              <button
                type="button"
                onClick={() => setSharing(true)}
                aria-label={t('books.menu.share')}
                className="btn border-0 h-auto min-h-[52px] min-w-[52px] shrink-0 bg-primary/10 px-4 text-17 font-medium text-primary md:min-h-14 md:px-6 hover:bg-primary/15"
              >
                <UserPlusIcon className="size-5" />
                <span aria-hidden className="hidden sm:inline">
                  {t('books.menu.share')}
                </span>
              </button>
            )}
          </div>
          {sharing && <ShareBookDialog id={id} title={book.title} onClose={() => setSharing(false)} />}

          <nav aria-labelledby="kapitler" className="flex flex-col gap-1 md:border-t md:border-base-300 md:pt-6">
            <h2 id="kapitler" className="sv-eyebrow scroll-mt-24 px-1 pb-2 md:scroll-mt-28 md:px-3">
              {t('review.chapterNav')}
            </h2>
            <ul className="flex flex-col gap-1">
              {list.map((chapter) => {
                const count = pageCount(chapter.wordCount);
                const now = here && player.chapterIndex === chapter.index;
                const row = `flex min-h-16 w-full items-center gap-3.5 rounded-2xl px-3 py-2 text-left hover:bg-base-200 focus-visible:bg-base-200 md:gap-4 ${now ? 'bg-base-200' : ''}`;
                const content = (
                  <>
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-base-300 text-sm font-bold">
                      {chapter.index + 1}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 md:flex-row md:items-center md:gap-4">
                      <span className="text-17 font-medium leading-snug [overflow-wrap:anywhere] md:flex-1">{chapter.title}</span>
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
      </section>
    </div>
  );
}
