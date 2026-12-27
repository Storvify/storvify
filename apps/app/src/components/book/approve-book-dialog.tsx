import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useI18n } from '../../i18n/i18n';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';

// Spørger, før bogen godkendes, fordi teksten så låses til oplæsningen. Det
// står her i stedet for under knappen.
export function ApproveBookDialog({
  pending,
  onApprove,
  onClose,
}: {
  pending: boolean;
  onApprove: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal modal-bottom sm:modal-middle"
      aria-labelledby="approve-book-title"
      onClose={onClose}
    >
      <motion.div
        {...drag.sheet}
        className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8"
      >
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="approve-book-title" className="text-22 font-bold leading-tight">
          {t('review.confirmTitle')}
        </h2>
        <p className="sv-muted mt-2 leading-relaxed">{t('review.lockNote')}</p>
        <div className="modal-action mt-6 flex-col-reverse gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="btn btn-lg border-0 bg-base-200 hover:bg-base-300 font-medium max-sm:w-full"
          >
            {t('review.confirmCancel')}
          </button>
          <button
            type="button"
            onClick={onApprove}
            disabled={pending}
            className="btn btn-lg btn-primary font-bold max-sm:w-full"
          >
            {pending && <span className="loading loading-spinner loading-sm" />}
            {t('review.approve')}
          </button>
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('review.confirmCancel')}</button>
      </form>
    </dialog>
  );
}
