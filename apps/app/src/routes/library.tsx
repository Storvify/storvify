import type { Session } from '@supabase/supabase-js';
import { useBooks } from '@storvify/api-client';
import type { Book, BookStatus } from '@storvify/shared';
import { Link, useOutletContext } from 'react-router';
import { GiftIcon, MicIcon, PlusIcon } from '../components/icons';
import { useI18n } from '../i18n/i18n';
import { initials, useDisplayName } from '../lib/user';

// Mærker efter designsystemets Badge-regler. Koral og turkis er altid fyldte.
const statusBadge: Record<BookStatus, string> = {
  draft: 'badge-ghost',
  interviewing: 'badge-accent',
  writing: 'badge-soft badge-neutral',
  editing: 'badge-secondary',
  generating_audio: 'badge-accent',
  ready: 'badge-primary',
  failed: 'badge-outline',
};

// De tre omslag fra canvasset, skiftevis efter placering.
const covers = [
  { book: 'bg-primary text-primary-content border-black/35', dots: ['bg-secondary', 'bg-primary-content'] },
  { book: 'bg-secondary text-secondary-content border-black/15', dots: ['bg-primary', 'bg-base-100'] },
  { book: 'bg-base-100 text-base-content border-base-300 outline outline-base-300', dots: ['bg-secondary', 'bg-primary'] },
];

const inProgress: BookStatus[] = ['draft', 'interviewing'];

function bookLink(book: Book): string {
  if (book.setupStep) return `/books/${book.id}/setup/${book.setupStep}`;
  if (inProgress.includes(book.status)) return `/books/${book.id}/story`;
  if (book.status === 'editing') return `/books/${book.id}/edit`;
  return `/books/${book.id}/read`;
}

function sinceDays(iso: string, locale: string): string {
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(Math.round((Date.parse(iso) - Date.now()) / 86_400_000), 'day');
}

function formatDuration(seconds: number, t: ReturnType<typeof useI18n>['t']): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours > 0
    ? t('duration.hoursMinutes', { hours, minutes: minutes % 60 })
    : t('duration.minutes', { minutes });
}

export function Library() {
  const { t, locale } = useI18n();
  const session = useOutletContext<Session>();
  const { data: books, isPending, error } = useBooks();
  const name = useDisplayName(session.user);

  if (isPending) return <p className="sv-muted">{t('library.loading')}</p>;
  if (error) return <p>{t('library.error')}</p>;

  const current = books
    .filter((book) => inProgress.includes(book.status))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const bookCount = t(books.length === 1 ? 'library.bookCount.one' : 'library.bookCount.other', {
    count: books.length,
  });
  const chaptersDone = books.reduce((sum, book) => sum + book.chapters.done, 0);
  const chapterCount = t(chaptersDone === 1 ? 'library.chapterCount.one' : 'library.chapterCount.other', {
    count: chaptersDone,
  });
  const audio = formatDuration(
    books.reduce((sum, book) => sum + book.audioSeconds, 0),
    t,
  );

  return (
    <div className="flex flex-1 flex-col gap-7 text-17 leading-relaxed md:gap-10 md:text-lg">
      <section className="flex items-center gap-4">
        {name && (
          <div className="hidden size-14 shrink-0 items-center justify-center rounded-full bg-secondary text-xl font-bold text-secondary-content md:flex">
            {initials(name)}
          </div>
        )}
        <div className="flex flex-col">
          <h1 className="sv-display text-28 leading-tight md:text-4xl">
            {name ? t('library.greeting', { name: name.split(/\s+/)[0] ?? name }) : t('library.greetingNoName')}
          </h1>
          <p className="sv-muted flex flex-wrap gap-x-4 text-15 md:gap-x-7 md:text-base">
            <span>{bookCount}</span>
            <span>{chapterCount}</span>
            <span>{t('library.audio', { duration: audio })}</span>
          </p>
        </div>
      </section>

      {current && (
        <section
          aria-labelledby="fortsaet"
          className="grid gap-4 rounded-box bg-primary p-5 text-primary-content md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:gap-x-10 md:gap-y-5 md:px-10 md:py-8"
        >
          <div className="flex flex-col gap-3 md:gap-4">
            <span className="sv-eyebrow">{t('continue.eyebrow')}</span>
            <div className="flex flex-col gap-0.5">
              <h2 id="fortsaet" className="text-22 font-bold leading-tight md:text-28">
                {current.title}
              </h2>
              <p className="text-15 text-primary-content/80 md:text-lg">
                {t('continue.lastActive', { ...current.chapters, when: sinceDays(current.updatedAt, locale) })}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-15 text-primary-content/80 md:text-base">
                <span>
                  {t(`progress.stage.${current.progress.stage}`)} · {t(`progress.actor.${current.progress.actor}`)}
                </span>
                <span>{t('progress.percent', { percent: current.progress.percent })}</span>
              </div>
              <progress
                className="progress progress-accent h-2 w-full"
                value={current.progress.percent}
                max={100}
                aria-label={t('progress.label')}
              />
            </div>
          </div>
          {/* Kun fra md: på mobil fylder den for meget, og knappen nedenfor gør det samme. */}
          <div className="relative hidden items-center justify-center md:col-start-2 md:row-span-2 md:row-start-1 md:flex md:min-h-36">
            <svg
              viewBox="0 0 520 260"
              preserveAspectRatio="none"
              fill="none"
              strokeLinecap="round"
              aria-hidden
              className="absolute inset-0 size-full"
            >
              <path d="M0 130 C 60 70, 110 70, 170 130 S 280 190, 340 130 S 450 70, 520 130" stroke="#FCE7E2" strokeOpacity="0.55" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
              <path d="M0 130 C 50 100, 100 160, 160 130 S 270 80, 330 130 S 440 170, 520 130" stroke="#FF665E" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
              <path d="M0 130 C 70 160, 120 90, 190 130 S 300 170, 360 130 S 460 95, 520 130" stroke="#18D8B6" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
            </svg>
            <Link
              to={bookLink(current)}
              aria-label={t('continue.record')}
              className="relative box-content flex size-14 items-center justify-center rounded-full border-[6px] border-primary bg-accent text-accent-content md:size-20 md:border-8"
            >
              <MicIcon className="size-6 md:size-8" />
            </Link>
          </div>
          <div className="flex">
            <Link
              to={bookLink(current)}
              className="btn h-auto min-h-12 w-full border-0 bg-primary-content px-6 text-base font-bold text-primary md:w-auto"
            >
              <MicIcon className="size-5" />
              {t('continue.button')}
            </Link>
          </div>
        </section>
      )}

      <section aria-labelledby="boeger" className="flex flex-col gap-[18px] md:gap-6">
        <div className="flex items-baseline justify-between">
          <h2 id="boeger" className="text-22 font-bold leading-tight md:text-28">
            {t('books.title')}
          </h2>
          <span className="sv-muted text-15">{bookCount}</span>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-8 lg:grid-cols-4">
          {books.map((book, index) => {
            const cover = covers[index % covers.length]!;
            return (
              <Link key={book.id} to={bookLink(book)} className="flex flex-col gap-2.5 md:gap-4">
                <div className="flex h-[196px] items-center justify-center rounded-[20px] bg-base-200 md:h-[264px] md:rounded-box">
                  <div
                    className={`flex h-[148px] w-[104px] flex-col justify-between rounded-[3px_8px_8px_3px] border-l-[5px] px-[11px] py-3 md:h-[200px] md:w-[140px] md:rounded-[4px_10px_10px_4px] md:border-l-[7px] md:px-4 md:py-[18px] ${cover.book}`}
                  >
                    {/* Omslaget er en tegning i fast størrelse, så titlen følger ikke tekststørrelsen. */}
                    <span className="sv-display text-[15px] leading-tight tracking-normal md:text-[19px]">{book.title}</span>
                    <span className="flex gap-[3px]" aria-hidden>
                      {cover.dots.map((dot) => (
                        <span key={dot} className={`size-[5px] rounded-full md:size-1.5 ${dot}`} />
                      ))}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col gap-0.5 md:gap-1">
                  <span className="text-base font-bold leading-snug md:text-lg">{book.title}</span>
                  <span className="sv-muted text-sm md:text-15">
                    {book.status === 'ready'
                      ? t('books.bookAndAudio', { duration: formatDuration(book.audioSeconds, t) })
                      : t('books.chapters', book.chapters)}
                  </span>
                  <span className={`badge mt-1.5 self-start text-13 font-medium ${statusBadge[book.status]}`}>
                    {book.status === 'interviewing' &&<MicIcon className="size-3.5" />}
                    {t(`status.${book.status}`)}
                  </span>
                </div>
              </Link>
            );
          })}
          <Link to="/books/create" className="flex flex-col gap-2.5 md:gap-4">
            <div className="flex h-[196px] flex-col items-center justify-center gap-3 rounded-[20px] border border-base-300 px-3 text-center md:h-[264px] md:gap-3.5 md:rounded-box">
              <span className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-content md:size-14">
                <PlusIcon className="size-[22px] md:size-6" />
              </span>
              <span className="text-base font-bold leading-snug md:text-17">{t('books.new')}</span>
            </div>
            <span className="sv-muted hidden text-15 md:block">{t('books.newHint')}</span>
          </Link>
        </div>
      </section>

      <section
        aria-labelledby="gave"
        className="flex flex-col gap-4 rounded-box bg-base-200 p-6 md:-mx-6 md:-mb-16 md:mt-auto md:flex-row md:items-center md:gap-10 md:rounded-none md:px-6 md:py-14 lg:-mx-12 lg:px-12 xl:-mx-24 xl:px-24"
      >
        <div className="flex max-w-[640px] flex-col gap-1 md:gap-1.5">
          <h2 id="gave" className="text-21 font-bold leading-tight md:text-26">
            {t('gift.title')}
          </h2>
          <p className="sv-muted text-base md:text-lg">{t('gift.text')}</p>
        </div>
        <Link to="/gifts" className="btn btn-secondary h-auto min-h-[52px] shrink-0 px-7 text-17 font-bold md:ml-auto md:min-h-14">
          <GiftIcon className="size-5" />
          {t('gift.button')}
        </Link>
      </section>
    </div>
  );
}
