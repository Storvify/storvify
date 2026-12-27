import type { Session } from '@supabase/supabase-js';
import { useBooks, usePayableBooks, useProfile } from '@storvify/api-client';
import { formatDuration, BOOK_STAGES, bookCardSubtitle, ownsBook, sharedByText, type Book, type SentBookStage } from '@storvify/shared';
import { useState, type CSSProperties } from 'react';
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router';
import { CoverBook } from '../../components/book/book-cover';
import { BookMenu } from '../../components/book/book-menu';
import { BookOpenIcon, CheckIcon, GiftIcon, GridIcon, ListIcon, LockIcon, MicIcon, PlayIcon, PlusIcon, UsersIcon } from '../../components/icons';
import { useI18n } from '../../i18n/i18n';
import { Spaced } from '../../components/ui/spaced';
import { useAvatarUrl, useDisplayName } from '../../lib/user';
import { Avatar } from '../../components/ui/avatar';
import { useDarkTheme } from '../../lib/theme';
import { currentStagePath } from '../../lib/stages';
import { bookPath, newBookPath } from '../../lib/paths';
import { FitTitle } from '../../components/book/fit-title';
import { HandoverOffers } from '../../components/library/handover-card';
import { InviteDialog } from '../../components/library/invite-dialog';
import { DarkModeHint } from '../../components/account/dark-mode-hint';
import { Onboarding } from '../../components/onboarding/onboarding';

// Visningen huskes pr. enhed, så kunden får den, de bedst kan lide, næste gang.
type View = 'grid' | 'list';
const VIEW_KEY = 'storvify.library.view';

function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function useView(): [View, (view: View) => void] {
  const [view, setView] = useState<View>(readView);
  const choose = (next: View) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // Uden lager huskes valget bare ikke.
    }
  };
  return [view, choose];
}

// Trin, hvor brugeren taler, så knappen viser en mikrofon.
const talking: SentBookStage[] = ['interview', 'memories'];

function bookLink(book: Book): string {
  // Færdige bøger åbnes på bogsiden. Bøger, der stadig laves, åbnes på deres
  // aktuelle trin (pages/book/book-entry.tsx).
  return book.progress.stage === 'ready' ? bookPath(book, 'read') : bookPath(book);
}

// På mobil står hver del af teksten ("Bog og lydbog", "6 kapitler") på sin egen
// linje, så tallet ikke deles fra sit ord. Fra md står de på én linje med luft
// imellem.
function CardSubtitle({ text }: { text: string | string[] }) {
  return (
    <span className="sv-muted flex flex-col text-sm md:flex-row md:flex-wrap md:gap-x-3 md:text-15">
      {[text].flat().map((part) => (
        <span key={part}>{part}</span>
      ))}
    </span>
  );
}

// En bog, en anden har delt med brugeren, så den ikke forveksles med ens egne:
// et ikon i kortets hjørne, der folder "Delt med dig" ud, når musen er over det,
// eller en linje i listen (inline). På mobil står navnet i ⋯-menuen.
function SharedBy({ book, inline = false }: { book: Book; inline?: boolean }) {
  const { t } = useI18n();
  const text = sharedByText(book, t);
  if (!text) return null;
  if (inline) {
    return (
      <span className="sv-muted flex items-center gap-1.5 text-sm md:text-15">
        <UsersIcon className="size-4 shrink-0" />
        <span className="truncate">{text}</span>
      </span>
    );
  }
  return (
    <span className="group/shared sv-muted absolute right-1.5 bottom-3 flex h-9 min-w-9 items-center justify-center rounded-full bg-base-100/80 px-2 md:right-3 md:h-11 md:min-w-11 md:px-3">
      <span
        aria-hidden
        className="max-w-0 overflow-hidden text-sm whitespace-nowrap opacity-0 transition-all duration-200 group-hover/shared:mr-2 group-hover/shared:max-w-32 group-hover/shared:opacity-100 group-focus-visible:mr-2 group-focus-visible:max-w-32 group-focus-visible:opacity-100 motion-reduce:transition-none"
      >
        {t('books.shared')}
      </span>
      <UsersIcon className="size-[18px] shrink-0 md:size-5" />
      <span className="sr-only">{text}</span>
    </span>
  );
}

// Indtil skrivningen starter, tælles fortalte emner, derefter skrevne
// kapitler. Et ukendt trin (ældre app) tæller kapitler. Bruges af både
// hjørnets ring og "Fortsæt hvor du slap", så de altid siger det samme.
function counted(book: Book): 'topics' | 'chapters' {
  const writing = BOOK_STAGES.indexOf('writing');
  const stage = book.progress.stage === 'unknown' ? -1 : BOOK_STAGES.indexOf(book.progress.stage);
  return stage !== -1 && stage < writing ? 'topics' : 'chapters';
}

const RING = 2 * Math.PI * 7;

// Hjørnet øverst til venstre: en ring med færdige kapitler, mens bogen laves,
// og en lyt-knap med lydbogens længde, når den er klar.
function CornerBadge({ book, inline = false }: { book: Book; inline?: boolean }) {
  const { t } = useI18n();
  const base =
    `${inline ? 'shrink-0' : 'absolute left-1.5 top-4'} flex h-9 items-center gap-1.5 whitespace-nowrap rounded-field border border-base-300 bg-base-100 pl-1 pr-2.5 text-[13px] font-medium leading-none md:left-3 md:h-11 md:gap-2 md:pl-2 md:pr-4 md:text-15`;
  // Alle hjørnets tilstande har samme udfyldte cirkel foran teksten.
  const dot = 'flex size-5 items-center justify-center rounded-full bg-primary text-primary-content md:size-7';

  // Varigheden er bredere end "4 af 8", så lyt-knappen skal stadig holde
  // afstand til ⋯-knappen ved "3 t 40 min". Af samme grund følger badgens tekst
  // ikke tekststørrelsen på mobil (text-[13px]), hvor kortet er fast i bredden.
  // Uden lyd åbner hjørnet bogen til læsning, indtil oplæsningen er bygget.
  // Bogen er lavet, men låst, til den er købt.
  if (book.progress.stage === 'sample') {
    return (
      <span className={base}>
        <span aria-hidden className={dot}>
          <LockIcon className="size-3 md:size-4" />
        </span>
        {t('books.lockedBadge')}
      </span>
    );
  }
  // Bogen er til gennemlæsning: hjørnet går dertil. Status er allerede
  // 'ready' fra købet, så det er trinnet, der siger, om bogen er færdig.
  if (book.progress.stage === 'review') {
    return (
      <Link to={bookPath(book, 'review')} aria-label={t('books.review', { title: book.title })} className={base}>
        <span aria-hidden className={dot}>
          <BookOpenIcon className="size-3 md:size-4" />
        </span>
        {t('books.reviewBadge')}
      </Link>
    );
  }
  if (book.progress.stage === 'ready' && book.audioSeconds === 0) {
    return (
      <Link to={bookPath(book, 'read')} aria-label={t('books.read', { title: book.title })} className={base}>
        <span aria-hidden className={dot}>
          <BookOpenIcon className="size-3 md:size-4" />
        </span>
        {t('books.readBadge')}
      </Link>
    );
  }
  if (book.progress.stage === 'ready') {
    const duration = formatDuration(book.audioSeconds, t);
    return (
      <Link to={`${bookPath(book, 'read')}?play=1`} aria-label={t('books.listen', { title: book.title, duration })} className={base}>
        <span className={dot}>
          <PlayIcon className="ml-px size-2 md:size-3" />
        </span>
        {duration}
      </Link>
    );
  }

  const counting = counted(book);
  const { done, total } = book[counting];
  // Uden emner eller kapitler (Fortæl frit, før AI'en har fundet dem) er der intet at tælle.
  // Så står der, hvad man skal gøre: fortælle.
  if (total === 0) {
    return (
      <span className={base}>
        <span aria-hidden className={dot}>
          <MicIcon className="size-3 md:size-4" />
        </span>
        {t('books.tellBadge')}
      </span>
    );
  }
  return (
    <span className={base}>
      {total > 0 && done >= total ? (
        <span aria-hidden className={dot}>
          <CheckIcon className="size-3 md:size-4" />
        </span>
      ) : (
        <svg viewBox="0 0 18 18" aria-hidden className="size-5 -rotate-90 md:size-7">
          {/* Sporet er lyst i mørk visning, så det, der mangler, kan ses. */}
          <circle cx="9" cy="9" r="7" fill="none" strokeWidth="2.5" className="stroke-base-300 dark:stroke-base-content/40" />
          <circle
            cx="9"
            cy="9"
            r="7"
            fill="none"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={`${(RING * done) / total} ${RING}`}
            style={{ '--sv-arc': `${(RING * done) / total}px` } as CSSProperties}
            className="sv-ring stroke-primary"
          />
        </svg>
      )}
      <span aria-hidden>{t('books.progress', { done, total })}</span>
      <span className="sr-only">{t(`books.${counting}`, { done, total })}</span>
    </span>
  );
}

// Gavebanneret afhænger ikke af bøgerne, så det står der også, mens de hentes.
// Det er en boks i sidens bredde med samme hjørner og luft som fortsæt-kortet.
function GiftBanner() {
  const { t } = useI18n();
  return (
    <section
      aria-labelledby="gave"
      className="flex flex-col gap-4 rounded-box bg-base-200 p-5 md:mt-auto md:flex-row md:items-center md:gap-10 md:px-10 md:py-8 lg:py-7"
    >
      <div className="flex flex-col gap-1 md:gap-1.5">
        <h2 id="gave" className="text-21 font-bold leading-tight md:text-26">
          {t('gift.title')}
        </h2>
        <p className="sv-muted text-balance text-base md:text-lg">{t('gift.text')}</p>
      </div>
      <Link to="/gifts" className="btn btn-secondary h-auto min-h-[52px] shrink-0 px-7 text-17 font-bold md:ml-auto md:min-h-14">
        <GiftIcon className="size-5" />
        {t('gift.button')}
      </Link>
    </section>
  );
}

// Skelettet følger overblikkets layout (hilsen, fortsæt-kort, bogkort), så siden ikke hopper, når bøgerne kommer.
// Bøgerne står som kort eller som rækker, alt efter den visning, brugeren har valgt.
function LibrarySkeleton({ view }: { view: View }) {
  const { t } = useI18n();
  return (
    <div aria-busy className="flex flex-1 flex-col gap-7 md:gap-10 md:short:gap-7">
      <span className="sr-only" role="status">{t('library.loading')}</span>
      <section aria-hidden className="flex items-center gap-4">
        <div className="skeleton hidden size-16 shrink-0 rounded-full md:block md:short:size-12" />
        <div className="flex flex-col gap-2.5">
          <div className="skeleton h-8 w-56 md:h-10 md:short:h-9 md:w-80" />
          <div className="skeleton h-4 w-48 md:w-64" />
        </div>
      </section>
      <div aria-hidden className="skeleton h-[248px] rounded-box md:h-[236px] md:short:h-[212px] lg:h-[158px] lg:short:h-[134px]" />
      <section aria-hidden className="flex flex-col gap-[18px] md:gap-6">
        <div className="flex items-baseline justify-between">
          <div className="skeleton h-7 w-28 md:h-8" />
          <div className="skeleton h-4 w-16" />
        </div>
        {view === 'list' ? (
          <div className="flex flex-col">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-2 border-t border-base-300 py-3 last:border-b md:gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3 p-1 md:gap-4">
                  <div className="skeleton h-[64px] w-12 shrink-0 rounded-[2px_5px_5px_2px] md:h-[72px] md:w-14" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    <div className="skeleton h-5 w-1/2 max-w-64" />
                    <div className="skeleton h-4 w-1/3 max-w-40" />
                  </div>
                </div>
                <div className="skeleton size-9 shrink-0 rounded-full" />
              </div>
            ))}
          </div>
        ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-8 md:short:gap-6 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`flex flex-col gap-2.5 md:gap-4 ${i === 3 ? 'max-lg:hidden' : ''} ${i === 2 ? 'max-md:hidden' : ''}`}>
              <div className="skeleton h-[224px] rounded-[20px] sm:h-[288px] md:short:h-[240px] md:rounded-box" />
              <div className="flex flex-col gap-1.5">
                <div className="skeleton h-5 w-3/4" />
                <div className="skeleton h-4 w-1/2" />
              </div>
            </div>
          ))}
        </div>
        )}
      </section>
      <GiftBanner />
    </div>
  );
}

export function Library() {
  const { t, locale } = useI18n();
  const session = useOutletContext<Session>();
  const { data: books, isPending, isFetching, error } = useBooks();
  const name = useDisplayName(session.user);
  const avatarUrl = useAvatarUrl(session.user);
  const [view, setView] = useView();
  const onboarded = useProfile(session.user.id).data?.onboarded ?? true;
  // Turen peger på eksemplerne. Sæt den til true for altid at vise dem uden bøger.
  const examples = !onboarded;
  // En invitation til en bog (pages/invite/invite.tsx) åbner i en modal her.
  const invite = (useLocation().state as { invite?: string } | null)?.invite;
  // Kom man fra en invitation, må der ikke dukke et ark om temaet op bagefter.
  const [invited] = useState(!!invite);
  const navigate = useNavigate();

  if (isPending) return <LibrarySkeleton view={view} />;
  if (error) return <p>{t('library.error')}</p>;

  const empty = books.length === 0 && !examples;
  // Boksen følger trinnet, ikke status: status er 'ready' fra købet, men bogen
  // bliver stadig skrevet, gennemlæst og læst op, og det skal bjælken vise.
  const current = books
    .filter((book) => book.status !== 'failed' && book.progress.stage !== 'ready' && book.progress.stage !== 'unknown')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  // Bogen er skrevet, men låst, til den bliver købt.
  const locked = current?.progress.stage === 'sample';
  // "Begynd en ny bog" som flise kun ved ingen eller én bog. Derefter er
  // "Ny bog" i toppen nok.
  const showNewTile = books.length < 2;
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
    <div className="flex flex-1 flex-col gap-7 text-17 leading-relaxed md:gap-10 md:short:gap-7 md:text-lg">
      <section className="flex items-center gap-4">
        {name && <Avatar name={name} url={avatarUrl} className="hidden size-16 text-2xl md:flex md:short:size-12 md:short:text-xl relative after:pointer-events-none after:absolute after:inset-0 after:rounded-full after:ring-[2.5px] after:ring-inset after:ring-base-300" />}
        <div className="flex flex-col">
          <h1 className="sv-display text-28 leading-tight md:text-4xl md:short:text-3xl">
            {name ? t('library.greeting', { name: name.split(/\s+/)[0] ?? name }) : t('library.greetingNoName')}
          </h1>
          <p className="sv-muted flex flex-wrap gap-x-4 text-15 md:gap-x-7 md:text-base">
            <span>{bookCount}</span>
            <span>{chapterCount}</span>
            <span>{t('library.audio', { duration: audio })}</span>
          </p>
        </div>
      </section>

      <PayableBooks />
      <HandoverOffers userId={session.user.id} />

      {/* Uden bøger står et eksempel, så en ny bruger kan se, hvad boksen viser (#120),
          og når turen er slut, én boks, der begynder den første bog. */}
      {empty && <FirstBook />}
      {books.length === 0 && examples && <ExampleContinue />}
      {current && (
        <section
          aria-labelledby="fortsaet"
          data-tour="continue"
          className={`sv-panel sv-panel-light grid gap-4 rounded-box bg-primary p-5 text-primary-content md:gap-5 md:px-10 md:py-8 md:short:py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-10 lg:py-7 lg:short:py-5`}
        >
          {/* På store skærme står tekst og knap på én række, så kortet er lavt. */}
          <div className="flex flex-col gap-3 md:gap-4">
            {/* En færdig, låst bog har ikke noget at fortsætte og ingen bjælke at
                fylde: boksen siger, at første kapitel er klar, og hvad man får ved at låse op. */}
            <span className="sv-eyebrow">
              {t(
                locked
                  ? 'continue.readyEyebrow'
                  : current.progress.stage === 'writing' ||
                      (current.progress.stage === 'voicing' && current.progress.actor !== 'user')
                    ? 'continue.writingEyebrow'
                    : 'continue.eyebrow',
              )}
            </span>
            {/* Striben har bogens farve, så to bøger med samme titel kan kendes fra hinanden. */}
            <div className="flex gap-3">
              <span aria-hidden className={`w-1.5 shrink-0 rounded-full ring-1 ring-primary-content/30 sv-cover-${current.coverColor}`} />
              <div className="flex flex-col gap-0.5">
                <h2 id="fortsaet" className="text-22 font-bold leading-tight md:text-28">
                  {current.title}
                </h2>
                <p className="text-15 text-primary-content/80 md:text-lg">
                  {/* Emner under interviewet, kapitler fra skrivningen, som ringen
                      på kortet. En Fortæl frit-bog har ingen emner eller kapitler,
                      før AI'en finder dem. */}
                  {locked
                        ? t('continue.readyLead')
                        : // Under oplæsningen arbejder vi; et kapiteltal ville ligne noget at gøre.
                          current.progress.stage === 'voicing'
                          ? t(current.progress.actor === 'user' ? 'books.stage.voicing.user' : 'continue.voicingLead')
                          : current[counted(current)].total > 0 &&
                            t(`continue.lastActive.${counted(current)}`, current[counted(current)])}
                </p>
              </div>
            </div>
          </div>
          <div className="flex lg:justify-end">
            <Link
              to={currentStagePath(current) ?? bookLink(current)}
              className="btn h-auto min-h-12 w-full border-0 bg-primary-content px-6 text-base font-bold text-primary md:w-auto"
            >
              {/* Knappen følger bogens aktuelle trin: mikrofon, hvor brugeren taler, ellers bogen. */}
              {locked ? (
                <LockIcon className="size-5" />
              ) : talking.includes(current.progress.stage) ? (
                <MicIcon className="size-5" />
              ) : (
                <BookOpenIcon className="size-5" />
              )}
              {t(`continue.button.${current.progress.stage}`)}
            </Link>
          </div>
        </section>
      )}

      {!empty && (
      <section aria-labelledby="boeger" className="flex flex-col gap-[18px] md:gap-6">
        <div className="flex items-baseline justify-between">
          <h2 id="boeger" className="text-22 font-bold leading-tight md:text-28">
            {t('books.title')}
          </h2>
          <div className="flex items-center gap-3">
            <span className="sv-muted text-15">{bookCount}</span>
            {/* Mobil: ét ikon, der skifter til den anden visning. */}
            <label className="swap swap-rotate size-9 cursor-pointer rounded-full border border-base-300 md:hidden">
              <input
                type="checkbox"
                checked={view === 'list'}
                onChange={(event) => setView(event.target.checked ? 'list' : 'grid')}
                aria-label={t(view === 'list' ? 'books.view.grid' : 'books.view.list')}
              />
              <GridIcon className="swap-on size-[18px]" />
              <ListIcon className="swap-off size-[18px]" />
            </label>
            <div role="group" aria-label={t('books.view')} className="hidden gap-1 md:flex rounded-full border border-base-300 p-0.5">
              {(
                [
                  ['grid', GridIcon, 'books.view.grid'],
                  ['list', ListIcon, 'books.view.list'],
                ] as const
              ).map(([value, Icon, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={view === value}
                  aria-label={t(label)}
                  title={t(label)}
                  onClick={() => setView(value)}
                  className={`flex size-9 cursor-pointer items-center justify-center rounded-full ${view === value ? 'bg-base-200' : 'text-base-content/50 hover:text-base-content'}`}
                >
                  <Icon className="size-[18px]" />
                </button>
              ))}
            </div>
          </div>
        </div>
        {view === 'list' ? (
          <div className="flex flex-col">
            {books.map((book, i) => {
              return (
                <div
                  key={book.id}
                  data-tour={i === 0 ? 'book' : undefined}
                  className="flex items-center gap-2 border-t border-base-300 py-3 last:border-b md:gap-3"
                >
                  <Link to={bookLink(book)} className="group flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-1 hover:bg-base-200 md:gap-4">
                    {/* Bogen står på en lille flade som i gittervisningen, så den kan ses på både lys og mørk baggrund. */}
                    <span
                      aria-hidden
                      className="flex shrink-0 items-center justify-center rounded-xl bg-base-200 px-3 py-1.5 transition-colors group-hover:bg-base-300"
                    >
                      <span
                        className={`flex h-[64px] w-12 items-start rounded-[2px_5px_5px_2px] border-l-4 p-1.5 md:h-[72px] md:w-14 sv-cover-${book.coverColor}`}
                      >
                        <span className="flex gap-0.5">
                          <span className="size-1 rounded-full bg-(--sv-dot-1)" />
                          <span className="size-1 rounded-full bg-(--sv-dot-2)" />
                        </span>
                      </span>
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="line-clamp-2 text-base font-bold leading-snug [overflow-wrap:anywhere] md:text-lg">{book.title}</span>
                      <SharedBy book={book} inline />
                      <CardSubtitle text={bookCardSubtitle(book, t, locale)} />
                    </span>
                  </Link>
                  {/* En fast kolonne, så mærkerne står på linje til venstre, selvom de er forskelligt brede. */}
                  <div className="flex min-w-[84px] shrink-0 md:min-w-32">
                    <CornerBadge book={book} inline />
                  </div>
                  <BookMenu id={book.id} title={book.title} cover={book.coverColor} subtitle={[sharedByText(book, t) ?? [], bookCardSubtitle(book, t, locale)].flat()} to={bookLink(book)} ready={book.status === 'ready'} creator={book.role === 'creator'} owner={ownsBook(book)} inline />
                </div>
              );
            })}
            {books.length === 0 && <ExampleBookRow />}
            {showNewTile && (
              <Link to={newBookPath()} data-tour="new-book" className="mt-4 flex items-center gap-3 self-start rounded-full bg-base-200 py-2 pr-5 pl-2 font-bold hover:bg-base-300">
                <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-content">
                  <PlusIcon className="size-5" />
                </span>
                {t('books.new')}
              </Link>
            )}
          </div>
        ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-8 md:short:gap-6 lg:grid-cols-4">
          {/* Onboardingens tur peger på den første bog (data-tour="book"). */}
          {books.map((book, i) => {
            return (
              <div key={book.id} data-tour={i === 0 ? 'book' : undefined} className="relative">
              <Link to={bookLink(book)} className="group flex flex-col gap-2.5 md:gap-4">
                {/* Samme luft under omslaget som over knapperne i toppen: 12 px
                    over ⋯ på mobil (BookMenu, top-3), 16 px fra md. Mellem sm og
                    md er kortet højt og bredt nok til 24 px; fra md ville omslaget
                    så ramme hjørnets badge i de smallere kolonner. */}
                <div className="relative flex h-[224px] items-end justify-center rounded-[20px] bg-base-200 pb-3 transition-colors group-hover:bg-base-300 group-focus-visible:bg-base-300 sm:h-[288px] sm:pb-6 md:short:h-[240px] md:rounded-box md:pb-4">
                  <div
                    className={`flex h-[148px] w-[104px] flex-col justify-between rounded-[3px_8px_8px_3px] border-l-[5px] px-[11px] py-3 sm:h-[200px] sm:w-[140px] sm:rounded-[4px_10px_10px_4px] sm:border-l-[7px] sm:px-4 sm:py-[18px] sv-cover-${book.coverColor}`}
                  >
                    {/* Omslaget er en tegning i fast størrelse, så titlen følger ikke tekststørrelsen og klippes efter fem linjer. Et for langt ord gør skriften mindre (FitTitle). */}
                    <FitTitle title={book.title} className="sv-display line-clamp-5 text-[15px] leading-tight tracking-normal sm:text-[19px]" />
                    <span className="flex gap-[3px]" aria-hidden>
                      <span className="size-[5px] rounded-full bg-(--sv-dot-1) sm:size-1.5" />
                      <span className="size-[5px] rounded-full bg-(--sv-dot-2) sm:size-1.5" />
                    </span>
                  </div>
                  <SharedBy book={book} />
                </div>
                <div className="flex flex-col gap-0.5 md:gap-1">
                  <span className="text-base font-bold leading-snug [overflow-wrap:anywhere] md:text-lg">{book.title}</span>
                      <CardSubtitle text={bookCardSubtitle(book, t, locale)} />
                </div>
              </Link>
              <CornerBadge book={book} />
              <BookMenu id={book.id} title={book.title} cover={book.coverColor} subtitle={[sharedByText(book, t) ?? [], bookCardSubtitle(book, t, locale)].flat()} to={bookLink(book)} ready={book.status === 'ready'} creator={book.role === 'creator'} owner={ownsBook(book)} />
              </div>
            );
          })}
          {books.length === 0 && <ExampleBookCard />}
          {showNewTile && (
            <Link to={newBookPath()} data-tour="new-book" className="group flex flex-col gap-2.5 md:gap-4">
              <div className="flex h-[224px] flex-col items-center justify-center gap-3 rounded-[20px] border border-base-300 px-3 text-center transition-colors group-hover:bg-base-200 group-focus-visible:bg-base-200 sm:h-[288px] md:gap-3.5 md:rounded-box">
                <span className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-content md:size-14">
                  <PlusIcon className="size-[22px] md:size-6" />
                </span>
                <span className="text-base font-bold leading-snug md:text-17">{t('books.new')}</span>
              </div>
              <span className="sv-muted hidden text-15 md:block">{t('books.newHint')}</span>
            </Link>
          )}
        </div>
        )}
      </section>
      )}

      {empty && <EmptyShelf />}

      <GiftBanner />
      {invite && <InviteDialog key={invite} token={invite} onClose={() => navigate('/', { replace: true, state: null })} />}
      {!onboarded && !invite && <Onboarding userId={session.user.id} hasBook={books.length > 0} loading={isFetching} />}
      {!invited && <DarkModeHint userId={session.user.id} createdAt={session.user.created_at} />}
    </div>
  );
}

// Bøger, en anden beder brugeren betale (docs/DOMAIN.md, "En voksen betaler").
function PayableBooks() {
  const { t } = useI18n();
  const { data } = usePayableBooks();
  return data?.books.map((book) => (
    <section
      key={book.id}
      aria-labelledby={`betal-${book.id}`}
      className="flex flex-col gap-4 rounded-box bg-base-200 p-5 md:flex-row md:items-center md:gap-10 md:px-10 md:py-8 lg:py-7"
    >
      <div className="flex min-w-0 gap-3">
        <span aria-hidden className={`w-1.5 shrink-0 rounded-full sv-cover-${book.coverColor}`} />
        <div className="flex min-w-0 flex-col gap-0.5 [overflow-wrap:anywhere]">
          <h2 id={`betal-${book.id}`} className="text-21 font-bold leading-tight md:text-26">
            {book.fromName ? t('payer.from', { from: book.fromName }) : t('payer.fromNoName')}
          </h2>
          <p className="text-base md:text-lg">{book.title}</p>
        </div>
      </div>
      <Link to={bookPath(book.id, 'pay')} className="btn btn-secondary h-auto min-h-[52px] shrink-0 px-7 text-17 font-bold md:ml-auto md:min-h-14">
        {t('payer.seePrice')}
      </Link>
    </section>
  ));
}

// Overblikket uden bøger, når turen er slut.
function FirstBook() {
  const { t } = useI18n();
  return (
    <section
      aria-labelledby="foerste"
      className="sv-panel sv-panel-light grid gap-4 rounded-box bg-primary p-5 text-primary-content md:gap-5 md:px-10 md:py-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-10 lg:py-7"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="foerste" className="text-22 font-bold leading-tight md:text-28">
          {t('library.empty')}
        </h2>
        <p className="text-15 text-primary-content/80 md:text-lg">{t('books.newHint')}</p>
      </div>
      <Link
        to={newBookPath()}
        className="btn h-auto min-h-12 w-full border-0 bg-primary-content px-6 text-base font-bold text-primary md:w-auto"
      >
        <PlusIcon className="size-5" />
        {t('continue.example.button')}
      </Link>
    </section>
  );
}

// En nedtonet bog, hvor den første bog kommer til at stå. Bordeaux kan næsten
// ikke ses på den mørke flade, så dér er bogen creme.
function EmptyShelf() {
  const { t } = useI18n();
  const dark = useDarkTheme();
  return (
    <section aria-labelledby="hylde" className="flex flex-col gap-[18px] md:gap-6">
      <h2 id="hylde" className="text-22 font-bold leading-tight md:text-28">
        {t('books.title')}
      </h2>
      <div className="flex flex-col items-center gap-5 rounded-box bg-base-200 px-5 py-10">
        <div className="opacity-60">
          <CoverBook title={t('continue.example.title')} cover={dark ? 'cream' : 'bordeaux'} />
        </div>
        <p className="sv-muted text-center">{t('library.emptyShelf')}</p>
      </div>
    </section>
  );
}

// Et bogkort med samme eksempel som "Fortsæt hvor du slap" ("Mit liv") til en
// bruger uden bøger, så man kan se, hvor bogen kommer til at ligge. Samme
// udseende som et rigtigt kort, men nedtonet, mærket som et eksempel og uden
// link. Onboardingens tur peger på det (data-example).
function ExampleBookCard() {
  const { t } = useI18n();
  return (
    <div data-tour="book" data-example className="relative flex flex-col gap-2.5 md:gap-4">
      <div className="flex h-[224px] items-end justify-center rounded-[20px] bg-base-200 pb-3 sm:h-[288px] sm:pb-6 md:short:h-[240px] md:rounded-box md:pb-4">
        <div className="flex h-[148px] w-[104px] flex-col justify-between rounded-[3px_8px_8px_3px] border-l-[5px] px-[11px] py-3 opacity-60 sm:h-[200px] sm:w-[140px] sm:rounded-[4px_10px_10px_4px] sm:border-l-[7px] sm:px-4 sm:py-[18px] sv-cover-cream">
          <span className="sv-display text-[15px] leading-tight tracking-normal sm:text-[19px]">
            {t('continue.example.title')}
          </span>
          <span className="flex gap-[3px]" aria-hidden>
            <span className="size-[5px] rounded-full bg-(--sv-dot-1) sm:size-1.5" />
            <span className="size-[5px] rounded-full bg-(--sv-dot-2) sm:size-1.5" />
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-0.5 opacity-60 md:gap-1">
        <span className="text-base font-bold leading-snug md:text-lg">{t('continue.example.title')}</span>
        <span className="sv-muted text-sm md:text-15">{t('continue.example.lead')}</span>
      </div>
      <span className="absolute left-1.5 top-4 flex h-9 items-center rounded-field border border-base-300 bg-base-100 px-2.5 text-[13px] font-medium md:left-3 md:h-11 md:px-4 md:text-15">
        {t('continue.example.badge')}
      </span>
    </div>
  );
}

// Det samme eksempel som en række i listevisningen.
function ExampleBookRow() {
  const { t } = useI18n();
  return (
    <div
      data-tour="book"
      data-example
      className="flex items-center gap-2 border-y border-base-300 py-3 md:gap-3"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3 p-1 opacity-60 md:gap-4">
        <span aria-hidden className="flex shrink-0 items-center justify-center rounded-xl bg-base-200 px-3 py-1.5">
          <span className="flex h-[64px] w-12 items-start rounded-[2px_5px_5px_2px] border-l-4 p-1.5 md:h-[72px] md:w-14 sv-cover-cream">
            <span className="flex gap-0.5">
              <span className="size-1 rounded-full bg-(--sv-dot-1)" />
              <span className="size-1 rounded-full bg-(--sv-dot-2)" />
            </span>
          </span>
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-base font-bold leading-snug md:text-lg">{t('continue.example.title')}</span>
          <span className="sv-muted text-sm md:text-15">{t('continue.example.lead')}</span>
        </span>
      </div>
      <span className="shrink-0 rounded-field border border-base-300 bg-base-100 px-2.5 py-2 text-[13px] font-medium leading-none md:px-4 md:text-15">
        {t('continue.example.badge')}
      </span>
    </div>
  );
}

// "Fortsæt hvor du slap" med dummy-indhold til en bruger uden bøger. Samme
// udseende som den rigtige boks, men nedtonet og mærket som et eksempel.
// Knappen starter den første bog. Onboardingens tur peger også på den
// (data-example giver trinnet en tekst, der passer til et eksempel).
function ExampleContinue() {
  const { t } = useI18n();
  return (
    <section
      aria-labelledby="eksempel"
      data-tour="continue"
      data-example
      className="sv-panel sv-panel-light grid gap-4 rounded-box bg-primary p-5 text-primary-content md:gap-5 md:px-10 md:py-8 md:short:py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-10 lg:py-7 lg:short:py-5"
    >
      <div className="flex flex-col gap-3 md:gap-4">
        <span className="flex flex-wrap items-center gap-2">
          <span className="sv-eyebrow">{t('continue.eyebrow')}</span>
          <span className="rounded-full bg-primary-content/15 px-2.5 py-0.5 text-13 font-bold">
            {t('continue.example.badge')}
          </span>
        </span>
        <div className="flex gap-3">
          <span aria-hidden className="w-1.5 shrink-0 rounded-full ring-1 ring-primary-content/30 sv-cover-cream" />
          <div className="flex flex-col gap-0.5 opacity-60">
            <h2 id="eksempel" className="text-22 font-bold leading-tight md:text-28">
              {t('continue.example.title')}
            </h2>
            <p className="text-15 text-primary-content/80 md:text-lg">
              <Spaced>
                {t('continue.example.lead')}
                {t('continue.example.when')}
              </Spaced>
            </p>
          </div>
        </div>
      </div>
      <div className="flex lg:justify-end">
        <Link
          to={newBookPath()}
          className="btn h-auto min-h-12 w-full border-0 bg-primary-content px-6 text-base font-bold text-primary md:w-auto"
        >
          <PlusIcon className="size-5" />
          {t('continue.example.button')}
        </Link>
      </div>
    </section>
  );
}
