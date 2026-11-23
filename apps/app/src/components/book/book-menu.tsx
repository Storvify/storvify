import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { Link, useLocation } from 'react-router';
import { useI18n } from '../../i18n/i18n';
import { DeleteBookDialog } from './delete-book-dialog';
import { BookOpenIcon, DownloadIcon, MicIcon, MoreIcon, PencilIcon, TrashIcon } from '../icons';
import { RenameBookDialog } from './rename-book-dialog';

// ⋯-knappen på bogkortet: dropdown fra md og op, bottom sheet på mobil. Lukker
// ved klik udenfor, Escape og enhver navigation, ligesom profilmenuen.
// Første punkt fortsætter bogen, indtil den er færdig. Derefter åbner det den.
// "Omdøb" og "Slet bog" lukker menuen og åbner hver sin dialog. Download har
// ingen backend endnu, så den vises, men er slået fra.
export function BookMenu({
  id,
  title,
  subtitle,
  to,
  ready,
  creator = true,
  inline = false,
}: {
  id: string;
  title: string;
  subtitle: string;
  to: string;
  ready: boolean;
  // Kun skaberen kan omdøbe og slette. Familien og køberen kan kun åbne bogen.
  creator?: boolean;
  // I listevisningen står knappen i rækken i stedet for i kortets hjørne.
  inline?: boolean;
}) {
  const { t } = useI18n();
  const { key } = useLocation();
  const MainIcon = ready ? BookOpenIcon : MicIcon;
  const mainLabel = t(ready ? 'books.menu.open' : 'books.menu.continue');
  const [openOn, setOpenOn] = useState<string | null>(null);
  if (openOn !== null && openOn !== key) setOpenOn(null);
  const open = openOn === key;
  const setOpen = (value: boolean) => setOpenOn(value ? key : null);
  // Arket på mobil lukkes også ved at trække det langt ned.
  const drag = useDragToClose(() => setOpen(false), { query: '(max-width: 767px)' });
  const [renaming, setRenaming] = useState(false);
  const askRename = () => {
    setOpen(false);
    setRenaming(true);
  };
  const [confirmDelete, setConfirmDelete] = useState(false);
  const askDelete = () => {
    setOpen(false);
    setConfirmDelete(true);
  };
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpenOn(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenOn(null);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={inline ? 'relative shrink-0' : 'absolute right-1.5 top-3 md:right-3 md:top-4'}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={t('books.actions', { title })}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex size-11 cursor-pointer items-center justify-center rounded-full border focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          open ? 'border-primary bg-primary text-primary-content' : 'border-base-300 bg-base-100'
        }`}
      >
        <MoreIcon className="size-[22px]" />
      </button>

      {open && (
        <>
          <div
            role="menu"
            aria-label={t('books.menuLabel', { title })}
            className="absolute right-0 top-full z-40 mt-3 hidden w-[236px] flex-col rounded-[20px] border border-base-300 bg-base-100 p-2 text-base shadow-[0_16px_40px_rgba(69,6,42,0.14)] md:flex"
          >
            <Link role="menuitem" to={to} className="flex min-h-12 items-center gap-3.5 rounded-[14px] px-3.5 font-medium hover:bg-base-200 focus-visible:bg-base-200">
              <MainIcon className="size-5" />
              {mainLabel}
            </Link>
            {creator && (
              <button type="button" role="menuitem" onClick={askRename} className="flex min-h-12 cursor-pointer items-center gap-3.5 rounded-[14px] px-3.5 text-left font-medium hover:bg-base-200 focus-visible:bg-base-200">
                <PencilIcon className="size-5" />
                {t('books.menu.rename')}
              </button>
            )}
            <button type="button" role="menuitem" disabled className="flex min-h-12 items-center gap-3.5 rounded-[14px] px-3.5 text-left font-medium opacity-50">
              <DownloadIcon className="size-5" />
              {t('books.menu.download')}
            </button>
            {creator && (
              <>
                <div className="mx-1.5 my-1.5 h-px bg-base-300" />
                <button type="button" role="menuitem" onClick={askDelete} className="flex min-h-12 cursor-pointer items-center gap-3.5 rounded-[14px] px-3.5 text-left font-bold text-error hover:bg-base-200 focus-visible:bg-base-200">
                  <TrashIcon className="size-5" />
                  {t('books.menu.delete')}
                </button>
              </>
            )}
          </div>

          <div className="fixed inset-0 z-50 md:hidden">
            <button
              type="button"
              aria-label={t('books.menu.close')}
              onClick={() => setOpen(false)}
              className="sv-overlay absolute inset-0"
            />
            <motion.section
              {...drag.sheet}
              role="dialog"
              aria-modal="true"
              aria-label={title}
              className="absolute inset-x-0 bottom-0 flex flex-col rounded-t-[24px] bg-base-100 px-4 pb-6 pt-2.5 text-17 shadow-[0_-8px_32px_rgba(43,2,25,0.18)]"
            >
              <div {...drag.handle} className="-mx-4 -mt-2.5 mb-1 flex justify-center pb-4 pt-3">
                <SheetHandle />
              </div>
              <div className="flex flex-col pb-3.5">
                <span className="text-19 font-bold leading-snug [overflow-wrap:anywhere]">{title}</span>
                <span className="sv-muted text-15">{subtitle}</span>
              </div>
              <div role="menu" className="flex flex-col border-t border-base-300 pt-1.5">
                <Link role="menuitem" to={to} className="flex min-h-14 items-center gap-3.5 px-1 font-medium">
                  <MainIcon className="size-[22px]" />
                  {mainLabel}
                </Link>
                {creator && (
                  <button type="button" role="menuitem" onClick={askRename} className="flex min-h-14 cursor-pointer items-center gap-3.5 px-1 text-left font-medium">
                    <PencilIcon className="size-[22px]" />
                    {t('books.menu.rename')}
                  </button>
                )}
                <button type="button" role="menuitem" disabled className="flex min-h-14 items-center gap-3.5 px-1 text-left font-medium opacity-50">
                  <DownloadIcon className="size-[22px]" />
                  {t('books.menu.download')}
                </button>
                {creator && (
                  <>
                    <div className="my-1.5 h-px bg-base-300" />
                    <button type="button" role="menuitem" onClick={askDelete} className="flex min-h-14 cursor-pointer items-center gap-3.5 px-1 text-left font-bold text-error">
                      <TrashIcon className="size-[22px]" />
                      {t('books.menu.delete')}
                    </button>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn border-0 bg-base-200 hover:bg-base-300 mt-4 h-auto min-h-[52px] text-17 font-bold"
              >
                {t('books.menu.close')}
              </button>
            </motion.section>
          </div>
        </>
      )}

      {renaming && <RenameBookDialog id={id} title={title} onClose={() => setRenaming(false)} />}
      {confirmDelete && <DeleteBookDialog id={id} title={title} onClose={() => setConfirmDelete(false)} />}
    </div>
  );
}
