import { Fragment, useEffect, useRef, useState, type ComponentType, type SVGProps } from 'react';
import { motion } from 'motion/react';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { Link, useLocation } from 'react-router';
import { useI18n } from '../../i18n/i18n';
import { Spaced } from '../ui/spaced';
import { DeleteBookDialog } from './delete-book-dialog';
import type { BookCoverColor } from '@storvify/shared';
import { BookOpenIcon, DownloadIcon, MicIcon, MoreIcon, PaletteIcon, PencilIcon, TrashIcon, UserPlusIcon } from '../icons';
import { CoverColorDialog } from './cover-color-dialog';
import { RenameBookDialog } from './rename-book-dialog';
import { ShareBookDialog } from './share-book-dialog';

// ⋯-knappen på bogkortet: dropdown fra md og op, bottom sheet på mobil. Lukker
// ved klik udenfor, Escape og enhver navigation, ligesom profilmenuen.
// Første punkt fortsætter bogen, indtil den er færdig. Derefter åbner det den,
// og skaberen kan dele den med familien ("Del bog").
// "Omdøb", "Skift farve" og "Slet bog" lukker menuen og åbner hver sin dialog. Download har
// ingen backend endnu, så den vises, men er slået fra.
export function BookMenu({
  id,
  title,
  cover,
  subtitle,
  to,
  ready,
  creator = true,
  inline = false,
}: {
  id: string;
  title: string;
  cover: BookCoverColor;
  subtitle: string | string[];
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
  const [sharing, setSharing] = useState(false);
  const askShare = () => {
    setOpen(false);
    setSharing(true);
  };
  const canShare = creator && ready;
  const [renaming, setRenaming] = useState(false);
  const askRename = () => {
    setOpen(false);
    setRenaming(true);
  };
  const [coloring, setColoring] = useState(false);
  const askColor = () => {
    setOpen(false);
    setColoring(true);
  };
  const [confirmDelete, setConfirmDelete] = useState(false);
  const askDelete = () => {
    setOpen(false);
    setConfirmDelete(true);
  };
  const ref = useRef<HTMLDivElement>(null);
  // Punkterne står både i dropdownen og i arket.
  const items: MenuItem[] = [
    { key: 'main', icon: MainIcon, label: mainLabel, to },
    ...(canShare ? [{ key: 'share', icon: UserPlusIcon, label: t('books.menu.share'), onClick: askShare }] : []),
    ...(creator
      ? [
          { key: 'rename', icon: PencilIcon, label: t('books.menu.rename'), onClick: askRename },
          { key: 'color', icon: PaletteIcon, label: t('books.menu.color'), onClick: askColor },
        ]
      : []),
    { key: 'download', icon: DownloadIcon, label: t('books.menu.download') },
    ...(creator ? [{ key: 'delete', icon: TrashIcon, label: t('books.menu.delete'), onClick: askDelete, danger: true }] : []),
  ];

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
            className="absolute right-0 top-full z-40 mt-3 hidden w-[236px] flex-col rounded-[20px] border border-base-300 bg-base-100 p-2 text-base shadow-(--sv-shadow-menu) md:flex"
          >
            <MenuItems items={items} />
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
              className="absolute inset-x-0 bottom-0 flex flex-col rounded-t-[24px] bg-base-100 px-4 pb-6 pt-2.5 text-17 shadow-(--sv-shadow-sheet)"
            >
              <div {...drag.handle} className="-mx-4 -mt-2.5 mb-1 flex justify-center pb-4 pt-3">
                <SheetHandle />
              </div>
              <div className="flex flex-col pb-3.5">
                <span className="text-19 font-bold leading-snug [overflow-wrap:anywhere]">{title}</span>
                <Spaced className="sv-muted text-15">{subtitle}</Spaced>
              </div>
              <div role="menu" className="flex flex-col border-t border-base-300 pt-1.5">
                <MenuItems items={items} sheet />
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

      {sharing && <ShareBookDialog id={id} title={title} onClose={() => setSharing(false)} />}
      {renaming && <RenameBookDialog id={id} title={title} onClose={() => setRenaming(false)} />}
      {coloring && <CoverColorDialog id={id} cover={cover} onClose={() => setColoring(false)} />}
      {confirmDelete && <DeleteBookDialog id={id} title={title} onClose={() => setConfirmDelete(false)} />}
    </div>
  );
}

type MenuItem = {
  key: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  // Et link, eller en knap med onClick. Uden nogen af dem er punktet slået fra.
  to?: string;
  onClick?: () => void;
  // Slet: rød og fed, og adskilt fra resten af en streg.
  danger?: boolean;
};

// Punkterne i dropdownen (fra md) eller i arket på mobil, der er større.
function MenuItems({ items, sheet = false }: { items: MenuItem[]; sheet?: boolean }) {
  const base = `flex items-center gap-3.5 ${sheet ? 'min-h-14 px-1' : 'min-h-12 rounded-[14px] px-3.5'}`;
  const hover = sheet ? '' : 'hover:bg-base-200 focus-visible:bg-base-200';
  const iconClass = sheet ? 'size-[22px]' : 'size-5';
  return items.map(({ key, icon: Icon, label, to, onClick, danger }) => {
    const content = (
      <>
        <Icon className={iconClass} />
        {label}
      </>
    );
    if (to) {
      return (
        <Link key={key} role="menuitem" to={to} className={`${base} font-medium ${hover}`}>
          {content}
        </Link>
      );
    }
    if (!onClick) {
      return (
        <button key={key} type="button" role="menuitem" disabled className={`${base} text-left font-medium opacity-50`}>
          {content}
        </button>
      );
    }
    return (
      <Fragment key={key}>
        {danger && <div className={`${sheet ? '' : 'mx-1.5 '}my-1.5 h-px bg-base-300`} />}
        <button
          type="button"
          role="menuitem"
          onClick={onClick}
          className={`${base} cursor-pointer text-left ${danger ? 'font-bold text-error' : 'font-medium'} ${hover}`}
        >
          {content}
        </button>
      </Fragment>
    );
  });
}
