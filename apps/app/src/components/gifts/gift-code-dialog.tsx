import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import { useGiftCode } from '../../lib/use-gift-code';
import { fieldClass, labelClass } from '../ui/field';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';

// Indløs et gavekort uden at forlade siden: kun kodefeltet. En gyldig kode
// går til gavens side (/gift/:code), hvor den indløses. Med onCode (login)
// slår siden selv koden op og giver svaret tilbage som pending og error;
// fejlen vises kun, så længe feltet har den kode, der blev sendt.
export function GiftCodeDialog({
  onClose,
  onCode,
  pending = false,
  error = null,
}: {
  onClose: () => void;
  onCode?: (code: string) => void;
  pending?: boolean;
  error?: string | null;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const [sent, setSent] = useState<string | null>(null);
  const { invalid, submit, inputProps } = useGiftCode(
    'gift-code-dialog',
    onCode &&
      ((code) => {
        setSent(code);
        onCode(code);
      }),
  );
  const lookupError = error && sent && inputProps.value.replace(/-/g, '') === sent ? error : null;

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="gift-code-dialog-title" onClose={onClose}>
      <motion.form
        {...drag.sheet}
        onSubmit={submit}
        noValidate
        className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8"
      >
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="gift-code-dialog-title" className="text-22 font-bold leading-tight">
          {t('giftCode.title')}
        </h2>
        <p className="sv-muted mt-1">{t('giftCode.lead')}</p>
        <div className="mt-5 flex flex-col gap-2">
          <label htmlFor="gift-code-dialog" className={labelClass}>
            {t('giftCode.label')}
          </label>
          <input
            {...inputProps}
            autoFocus
            placeholder="ABCD-EFGH-2345"
            aria-invalid={invalid || !!lookupError || undefined}
            aria-describedby={invalid || lookupError ? 'gift-code-dialog-hint gift-code-dialog-error' : 'gift-code-dialog-hint'}
            className={`${fieldClass} h-12 font-mono tracking-[0.14em] uppercase placeholder:opacity-40`}
          />
          <span id="gift-code-dialog-hint" className="sv-muted text-15">
            {t('giftCode.hint')}
          </span>
          {(invalid || lookupError) && (
            <span id="gift-code-dialog-error" role="alert" className="text-15 font-medium text-error">
              {invalid ? t('giftCode.invalid') : lookupError}
            </span>
          )}
        </div>
        <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => ref.current?.close()} className="btn btn-lg btn-ghost">
            {t('changePassword.cancel')}
          </button>
          {/* Ikke disabled: daisyUI gør en disabled knap grå. */}
          <button type="submit" aria-busy={pending} className="btn btn-lg btn-primary font-bold">
            {pending && <span className="loading loading-spinner loading-sm" />}
            {t('gifts.redeemShort')}
          </button>
        </div>
      </motion.form>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('changePassword.cancel')}</button>
      </form>
    </dialog>
  );
}
