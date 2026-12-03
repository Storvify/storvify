import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';

// Bekræftelsen ved "Start forfra" i optageren, bygget som "Slet bog": i midten
// på desktop og som et ark fra bunden på mobil. Escape, klik udenfor og
// "Behold den" lukker den, og optagelsen bliver stående på pause.
export function RestartDialog({ onClose, onRestart }: { onClose: () => void; onRestart: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  // Et tryk lige efter, at modalen er åbnet, er et dobbelttryk på "Start
  // forfra" og sletter ikke.
  const [openedAt] = useState(() => Date.now());

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="restart-title" onClose={onClose}>
      <motion.div {...drag.sheet} className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8">
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="restart-title" className="text-22 font-bold leading-tight">
          {t('interview.restartConfirm')}
        </h2>
        <p className="sv-muted mt-2 leading-relaxed">{t('interview.restartText')}</p>
        <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => ref.current?.close()} className="btn btn-lg btn-ghost">
            {t('interview.restartKeep')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (Date.now() - openedAt < 500) return;
              onRestart();
              ref.current?.close();
            }}
            className="btn btn-lg btn-error font-bold"
          >
            {t('interview.restartDelete')}
          </button>
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('interview.restartKeep')}</button>
      </form>
    </dialog>
  );
}
