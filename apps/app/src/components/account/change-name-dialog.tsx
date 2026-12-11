import { useUpdateName } from '@storvify/api-client';
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/i18n';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { FormError } from '../ui/form-error';
import { PERSON_NAME_MAX } from '@storvify/shared';

// Ret navnet fra indstillinger. Samme ramme som omdøb bog: feltet er udfyldt
// og markeret, så man kan skrive det nye med det samme. Navnet vises overalt i
// appen; bøger, der allerede er skrevet, ændres ikke.
export function ChangeNameDialog({ userId, name, onClose }: { userId: string; name: string; onClose: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(name);
  const update = useUpdateName(userId);

  useEffect(() => {
    ref.current?.showModal();
    input.current?.select();
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    update.mutate({ name: value.trim() }, { onSuccess: () => ref.current?.close() });
  }

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="change-name-title" onClose={onClose}>
      <motion.form
        {...drag.sheet}
        onSubmit={submit}
        className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8"
      >
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="change-name-title" className="text-22 font-bold leading-tight">
          {t('changeName.title')}
        </h2>
        <fieldset className="fieldset mt-4">
          <legend className="fieldset-legend">
            <label htmlFor="change-name-input">{t('settings.name')}</label>
          </legend>
          <input
            ref={input}
            id="change-name-input"
            name="name"
            autoComplete="name"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            maxLength={PERSON_NAME_MAX}
            required
            className="input input-lg w-full text-[17px]"
          />
        </fieldset>
        {update.isError && (
          <div className="mt-3">
            <FormError>{t('settings.saveError')}</FormError>
          </div>
        )}
        <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => ref.current?.close()} className="btn btn-lg btn-ghost">
            {t('changePassword.cancel')}
          </button>
          <button type="submit" disabled={!value.trim() || update.isPending} className="btn btn-lg btn-primary font-bold">
            {update.isPending && <span className="loading loading-spinner loading-sm" />}
            {t(update.isPending ? 'changePassword.saving' : 'changePassword.save')}
          </button>
        </div>
      </motion.form>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('changePassword.cancel')}</button>
      </form>
    </dialog>
  );
}
