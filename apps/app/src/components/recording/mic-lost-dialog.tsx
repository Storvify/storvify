import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useI18n } from '../../i18n/i18n';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';

// Mikrofonen holdt op med at give lyd midt i en optagelse (useRecorder,
// micLost). Optagelsen holder pause eller står som kladde, så intet er tabt;
// dialogen siger det, og "Fortsæt" i optageren går videre, når mikrofonen virker.
export function MicLostDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="mic-lost-title" onClose={onClose}>
      <motion.div {...drag.sheet} className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8">
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="mic-lost-title" className="text-22 font-bold leading-tight">
          {t('recorder.micLost.title')}
        </h2>
        <p className="sv-muted mt-2 leading-relaxed">{t('recorder.micLost.text')}</p>
        <div className="modal-action mt-6">
          <button type="button" onClick={() => ref.current?.close()} className="btn btn-lg btn-primary font-bold max-sm:w-full">
            {t('recorder.micLost.ok')}
          </button>
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('recorder.micLost.ok')}</button>
      </form>
    </dialog>
  );
}
