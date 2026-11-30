import { motion } from 'motion/react';
import { useEffect, useRef, type PointerEvent } from 'react';
import { CopyIcon, PencilIcon, TrashIcon } from '../icons';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { useI18n } from '../../i18n/i18n';

// Hvor længe et afsnit holdes inde, før menuen åbner, og hvor langt fingeren
// må flytte sig undervejs. Flytter den sig mere, ruller man, og intet sker.
const HOLD_MS = 500;
const HOLD_SLOP_PX = 10;

/**
 * Hold et afsnit inde på en skærm uden mus. Musen ignoreres, så det kun er
 * fingeren, der åbner menuen. Telefonens egen menu (markér tekst) slås fra.
 */
export function useLongPress(onLongPress: () => void) {
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const clear = () => {
    window.clearTimeout(timer.current);
    start.current = null;
  };
  useEffect(() => clear, []);
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return;
      start.current = { x: event.clientX, y: event.clientY };
      timer.current = window.setTimeout(() => {
        start.current = null;
        navigator.vibrate?.(10);
        onLongPress();
      }, HOLD_MS);
    },
    onPointerMove: (event: PointerEvent) => {
      const from = start.current;
      if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > HOLD_SLOP_PX) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
  };
}

// Menuen, når man holder et afsnit inde på mobil: et ark fra bunden, som
// bogmenuen. "Rediger" og "Slet" kun, mens svarene kan rettes.
export function AnswerMenu({
  source,
  editable,
  onEdit,
  onCopy,
  onDelete,
  onClose,
}: {
  // Linjen om afsnittet ("Indtalt", "4 min", "12. nov."), så man ved, hvilket det er.
  source: string[];
  editable: boolean;
  onEdit: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const drag = useDragToClose(onClose, { query: '(hover: none)' });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const item = 'flex min-h-14 cursor-pointer items-center gap-3.5 px-1 text-left font-medium';

  return (
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label={t('answers.menuClose')} onClick={onClose} className="sv-overlay absolute inset-0" />
      <motion.section
        {...drag.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={source.join(', ')}
        className="absolute inset-x-0 bottom-0 flex flex-col rounded-t-[24px] bg-base-100 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2.5 text-17 shadow-(--sv-shadow-sheet)"
      >
        <div {...drag.handle} className="-mx-4 -mt-2.5 mb-1 flex justify-center pb-4 pt-3">
          <SheetHandle />
        </div>
        <p className="sv-muted flex flex-wrap gap-x-4 pb-3.5 text-15">
          {source.map((part) => (
            <span key={part}>{part}</span>
          ))}
        </p>
        <div role="menu" className="flex flex-col border-t border-base-300 pt-1.5">
          {editable && (
            <button type="button" role="menuitem" onClick={onEdit} className={item}>
              <PencilIcon className="size-[22px]" />
              {t('answers.edit')}
            </button>
          )}
          <button type="button" role="menuitem" onClick={onCopy} className={item}>
            <CopyIcon className="size-[22px]" />
            {t('answers.copyShort')}
          </button>
          {editable && (
            <>
              <div className="my-1.5 h-px bg-base-300" />
              <button type="button" role="menuitem" onClick={onDelete} className={`${item} font-bold text-error`}>
                <TrashIcon className="size-[22px]" />
                {t('answers.deleteShort')}
              </button>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="btn border-0 bg-base-200 hover:bg-base-300 mt-4 h-auto min-h-[52px] text-17 font-bold"
        >
          {t('answers.menuClose')}
        </button>
      </motion.section>
    </div>
  );
}

// Når man går fra emnet med rettelser, der ikke er gemt. Gem er det første
// valg, så et tryk på den tydelige knap aldrig smider noget væk. Escape, klik
// udenfor og et træk ned bliver på siden.
export function UnsavedDialog({
  pending,
  failed,
  onSave,
  onDiscard,
  onStay,
}: {
  pending: boolean;
  failed: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onStay: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="unsaved-title" onClose={onStay}>
      <motion.div {...drag.sheet} className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8">
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="unsaved-title" className="text-22 font-bold leading-tight">
          {t('answers.unsavedTitle')}
        </h2>
        <p className="sv-muted mt-4 leading-relaxed">{t('answers.unsavedText')}</p>
        {failed && (
          <p role="alert" className="mt-3 font-medium text-error">
            {t('answers.saveError')}
          </p>
        )}
        <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" disabled={pending} onClick={onDiscard} className="btn btn-lg btn-ghost">
            {t('answers.unsavedDiscard')}
          </button>
          <button type="button" disabled={pending} onClick={onSave} className="btn btn-lg btn-primary font-bold">
            {pending && <span className="loading loading-spinner loading-sm" />}
            {t('answers.save')}
          </button>
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('answers.cancel')}</button>
      </form>
    </dialog>
  );
}

// Bekræftelsen før et afsnit slettes. Den oprindelige tekst gemmes ikke, så
// det kan ikke fortrydes. I midten på desktop og som et ark fra bunden på mobil.
export function DeleteAnswerDialog({
  text,
  pending,
  failed,
  onConfirm,
  onClose,
}: {
  // Afsnittets tekst, så man kan se, at det er det rigtige, der slettes.
  text: string;
  pending: boolean;
  failed: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="delete-answer-title" onClose={onClose}>
      <motion.div {...drag.sheet} className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8">
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="delete-answer-title" className="text-22 font-bold leading-tight">
          {t('answers.deleteTitle')}
        </h2>
        {/* Starten af afsnittet, højst tre linjer. */}
        <blockquote className="mt-4 line-clamp-3 border-l-[3px] border-base-300 pl-3 leading-relaxed whitespace-pre-wrap">
          {text}
        </blockquote>
        <p className="sv-muted mt-4 leading-relaxed">{t('answers.deleteText')}</p>
        {failed && (
          <p role="alert" className="mt-3 font-medium text-error">
            {t('answers.deleteError')}
          </p>
        )}
        <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => ref.current?.close()} className="btn btn-lg btn-ghost">
            {t('answers.cancel')}
          </button>
          <button type="button" disabled={pending} onClick={onConfirm} className="btn btn-lg btn-error font-bold">
            {pending && <span className="loading loading-spinner loading-sm" />}
            {t('answers.deleteConfirm')}
          </button>
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('answers.cancel')}</button>
      </form>
    </dialog>
  );
}
