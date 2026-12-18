import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useI18n } from '../../i18n/i18n';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';

// Mailen har allerede en konto (isExistingAccount), så Supabase har ikke sendt
// en kode. Dialogen tilbyder login med mailen udfyldt, eller at bruge en anden
// mail. onClose kaldes med true, når man vil bruge en anden mail.
export function AccountExistsDialog({ email, onClose }: { email: string; onClose: (otherEmail: boolean) => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const otherEmail = useRef(false);
  const drag = useDragToClose(() => ref.current?.close());

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal modal-bottom sm:modal-middle"
      aria-labelledby="account-exists-title"
      onClose={() => onClose(otherEmail.current)}
    >
      <motion.div {...drag.sheet} className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8">
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="account-exists-title" className="text-22 font-bold leading-tight">
          {t('signup.exists.title')}
        </h2>
        <p className="sv-muted mt-2 leading-relaxed">{t('signup.exists.text', { email })}</p>
        <div className="mt-6 flex flex-col gap-2">
          <Link to="/login" state={{ email }} className="btn btn-lg btn-primary font-bold">
            {t('signup.toLogin')}
          </Link>
          <button
            type="button"
            className="btn btn-lg btn-ghost"
            onClick={() => {
              otherEmail.current = true;
              ref.current?.close();
            }}
          >
            {t('signup.exists.otherEmail')}
          </button>
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('signup.exists.otherEmail')}</button>
      </form>
    </dialog>
  );
}
