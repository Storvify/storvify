import { useRenameBook } from '@storvify/api-client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { useI18n } from '../../i18n/i18n';
import { BOOK_TITLE_MAX } from '@storvify/shared';

// Omdøbning af en bog. Samme ramme som slet-dialogen: i midten på desktop og
// som et ark fra bunden på mobil. Feltet er udfyldt med titlen og markeret, så
// man kan skrive en ny med det samme. Når titlen er gemt, lukker dialogen, og
// kortet viser den nye.
export function RenameBookDialog({
  id,
  title,
  onClose,
}: {
  id: string;
  title: string;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(title);
  const rename = useRenameBook();

  useEffect(() => {
    ref.current?.showModal();
    input.current?.select();
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    rename.mutate({ id, title: value.trim() }, { onSuccess: () => ref.current?.close() });
  };

  return (
    <dialog
      ref={ref}
      className="modal modal-bottom sm:modal-middle"
      aria-labelledby="rename-book-title"
      onClose={onClose}
    >
      <motion.form
        {...drag.sheet}
        onSubmit={submit}
        className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8"
      >
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="rename-book-title" className="text-22 font-bold leading-tight">
          {t('books.rename.title')}
        </h2>
        <fieldset className="fieldset mt-4">
          <legend className="fieldset-legend">
            <label htmlFor="rename-book-input">{t('books.rename.label')}</label>
          </legend>
          <input
            ref={input}
            id="rename-book-input"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            maxLength={BOOK_TITLE_MAX}
            className="input input-lg w-full text-[17px]"
          />
        </fieldset>
        {rename.isError && (
          <p role="alert" className="mt-3 font-medium text-error">
            {t('books.rename.error')}
          </p>
        )}
        <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="btn btn-lg btn-ghost"
          >
            {t('books.rename.cancel')}
          </button>
          <button
            type="submit"
            disabled={!value.trim() || rename.isPending}
            className="btn btn-lg btn-primary font-bold"
          >
            {t(rename.isPending ? 'books.rename.saving' : 'books.rename.save')}
          </button>
        </div>
      </motion.form>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('books.rename.cancel')}</button>
      </form>
    </dialog>
  );
}
