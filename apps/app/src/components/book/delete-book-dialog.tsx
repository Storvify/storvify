import { useDeleteBook } from '@storvify/api-client';
import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { useI18n } from '../../i18n/i18n';

// Bekræftelsen før en bog slettes. I midten på desktop og som et ark fra bunden
// på mobil, ligesom mini-guiden. Escape, klik udenfor og "Annuller" lukker den.
// Når bogen er slettet, forsvinder kortet fra listen, og dialogen med det.
export function DeleteBookDialog({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const remove = useDeleteBook();

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="delete-book-title" onClose={onClose}>
      <motion.div {...drag.sheet} className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8">
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="delete-book-title" className="text-22 font-bold leading-tight">
          {t('books.delete.title', { title })}
        </h2>
        <p className="sv-muted mt-2 leading-relaxed">{t('books.delete.text')}</p>
        {remove.isError && (
          <p role="alert" className="mt-3 font-medium text-error">
            {t('books.delete.error')}
          </p>
        )}
        <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => ref.current?.close()} className="btn btn-lg btn-ghost border-base-300">
            {t('books.delete.cancel')}
          </button>
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => remove.mutate(id)}
            className="btn btn-lg btn-error font-bold"
          >
            {t(remove.isPending ? 'books.delete.deleting' : 'books.delete.confirm')}
          </button>
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('books.delete.cancel')}</button>
      </form>
    </dialog>
  );
}
