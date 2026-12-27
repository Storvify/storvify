import { useBook, useBookChapters } from '@storvify/api-client';
import { readerPages, type BookChapter, type ReaderPage } from '@storvify/shared';
import { motion } from 'motion/react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ChevronLeftIcon, ChevronRightIcon, ListIcon, XIcon } from '../../components/icons';
import { ReportTextLink } from '../../components/book/report-text';
import { SheetHandle, useDragToClose } from '../../components/ui/drag-to-close';
import { Spaced } from '../../components/ui/spaced';
import { useI18n } from '../../i18n/i18n';
import { bookPath } from '../../lib/paths';
import { saveReaderPlace } from '../../lib/reader-place';

// Læseren (#65): en færdig bog læses side for side. Siderne deles med samme
// regel som sidetallet (readerPages i @storvify/shared). Man bladrer med
// knapperne, ved at swipe på mobil og med piletasterne. Siden ligger i
// layoutet som bogsiden, så lyden spiller videre, og mini-playeren står nederst.
export function Reader() {
  const { id = '', page = '' } = useParams();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { data: book, isPending, error } = useBook(id);
  const chapters = useBookChapters(id);
  const list = chapters.data?.chapters;
  const pages = useMemo(() => (list ? readerPages(list) : []), [list]);
  const [contents, setContents] = useState(false);
  const number = Number(page);
  const current: ReaderPage | undefined = pages[number - 1];
  const first = current?.paragraphIds[0];
  const bookId = book?.id;

  // Stedet huskes, så "Læs" på bogsiden åbner her næste gang.
  useEffect(() => {
    if (bookId && first) saveReaderPlace(bookId, first);
  }, [bookId, first]);

  // Et bladr erstatter adressen, så browserens tilbage ikke går side for side.
  const go = (to: number) => {
    if (to < 1 || to > pages.length) return;
    void navigate(bookPath(id, 'read', to), { replace: true });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (contents || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable]')) return;
      if (event.key === 'ArrowRight') go(number + 1);
      if (event.key === 'ArrowLeft') go(number - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Swipe med fingeren: et vandret træk på mindst 60 px bladrer.
  const start = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (event: PointerEvent) => {
    start.current = event.pointerType === 'touch' ? { x: event.clientX, y: event.clientY } : null;
  };
  const onPointerUp = (event: PointerEvent) => {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const dx = event.clientX - from.x;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(event.clientY - from.y)) return;
    go(dx < 0 ? number + 1 : number - 1);
  };

  if (isPending || chapters.isPending) return null;
  if (error || chapters.error) return <Navigate to="/" replace />;
  // Kun en færdig bog læses her; ellers sender indgangen til det rigtige trin.
  if (book.progress.stage !== 'ready') return <Navigate to={bookPath(id)} replace />;
  if (!current) return <Navigate to={bookPath(id, 'read', 1)} replace />;

  const chapter = chapters.data.chapters.find((c) => c.index === current.chapterIndex)!;
  const text = new Map(chapter.paragraphs.map((p) => [p.id, p.text]));
  // Kapitlets titel står stort på dets første side, ellers kun øverst.
  const opens = pages.findIndex((p) => p.chapterIndex === chapter.index) === number - 1;

  return (
    <article
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (start.current = null)}
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="sv-eyebrow min-w-0">
          <Spaced>
            {t('reader.chapter', { number: chapter.index + 1 })}
            {!opens && chapter.title}
          </Spaced>
        </p>
        <button
          type="button"
          onClick={() => setContents(true)}
          className="btn border-0 bg-base-200 hover:bg-base-300 shrink-0 gap-1.5 rounded-full pr-4 pl-3 text-[15px] font-medium"
        >
          <ListIcon className="size-5" />
          {t('reader.contents')}
        </button>
      </div>

      {opens && (
        <h1 className="sv-display mt-6 text-[32px] leading-tight lg:text-5xl">{chapter.title}</h1>
      )}
      <div className="mt-6 flex flex-1 flex-col gap-5 text-[19px] leading-[1.7] lg:mt-8 lg:text-[21px]">
        {current.paragraphIds.map((pid) => (
          <p key={pid}>{text.get(pid)}</p>
        ))}
      </div>

      <div className="mt-10 flex justify-center">
        <ReportTextLink
          key={number}
          bookId={id}
          index={chapter.index}
          shown={(p) => current.paragraphIds.includes(p.id)}
        />
      </div>
      <nav aria-label={t('reader.pages')} className="mt-4 flex items-center justify-between gap-3">
        <PageButton
          hidden={number === 1}
          label={t('reader.previous')}
          onClick={() => go(number - 1)}
          className="bg-base-200 hover:bg-base-300"
        >
          <ChevronLeftIcon className="size-6" />
        </PageButton>
        <span aria-live="polite" className="text-[15px] sv-muted">
          {t('reader.page', { current: number, total: pages.length })}
        </span>
        <PageButton
          hidden={number === pages.length}
          label={t('reader.next')}
          onClick={() => go(number + 1)}
          className="btn-primary"
        >
          <ChevronRightIcon className="size-6" />
        </PageButton>
      </nav>

      <Contents
        open={contents}
        onClose={() => setContents(false)}
        chapters={chapters.data.chapters}
        pages={pages}
        here={chapter.index}
        onPick={(to) => {
          setContents(false);
          go(to);
        }}
      />
    </article>
  );
}

// Forrige og næste side. På første og sidste side står knappen usynlig, så
// sidetallet bliver i midten.
function PageButton({
  hidden,
  label,
  onClick,
  className,
  children,
}: {
  hidden: boolean;
  label: string;
  onClick: () => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      className={`btn btn-circle size-14 border-0 ${className} ${hidden ? 'invisible' : ''}`}
    >
      {children}
    </button>
  );
}

// Indholdsfortegnelsen: kapitlerne med den side, de begynder på. Et bundark på
// mobil og en dialog midt på skærmen fra sm (docs/STYLEGUIDE.md, "Ark og modaler").
function Contents({
  open,
  onClose,
  chapters,
  pages,
  here,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  chapters: BookChapter[];
  pages: ReaderPage[];
  here: number;
  onPick: (page: number) => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const drag = useDragToClose(() => ref.current?.close());

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="modal modal-bottom sm:modal-middle"
      aria-labelledby={titleId}
      onClose={onClose}
    >
      <motion.div
        {...drag.sheet}
        className="modal-box flex max-h-[90dvh] flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-lg sm:p-8"
      >
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-4 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <div {...drag.handle} className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="sv-display text-[26px] leading-tight">
            {t('reader.contents')}
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={t('guide.close')}
            className="btn btn-ghost btn-circle -mt-1 -mr-2"
          >
            <XIcon className="size-5" />
          </button>
        </div>
        <ul className="-mx-3 mt-4 flex flex-col gap-1 overflow-y-auto">
          {chapters.map((chapter) => {
            const page = pages.findIndex((p) => p.chapterIndex === chapter.index) + 1;
            const now = chapter.index === here;
            return (
              <li key={chapter.index}>
                <button
                  type="button"
                  onClick={() => onPick(page)}
                  aria-current={now ? 'page' : undefined}
                  className={`flex min-h-14 w-full items-center gap-3.5 rounded-2xl px-3 py-2 text-left hover:bg-base-200 focus-visible:bg-base-200 ${now ? 'bg-base-200' : ''}`}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-base-300 text-sm font-bold">
                    {chapter.index + 1}
                  </span>
                  <span
                    className={`flex-1 text-17 leading-snug [overflow-wrap:anywhere] ${now ? 'font-bold' : 'font-medium'}`}
                  >
                    {chapter.title}
                  </span>
                  <span className="shrink-0 text-sm sv-muted">
                    {now ? t('reader.here') : t('reader.startsAt', { page })}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </motion.div>
    </dialog>
  );
}
