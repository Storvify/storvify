import { useUpdateBookCover } from '@storvify/api-client';
import { BookCoverColorSchema, type BookCoverColor } from '@storvify/shared';
import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { useI18n } from '../../i18n/i18n';
import { CheckIcon } from '../icons';

// Omslagets farve. Samme ramme som omdøb-dialogen. Et tryk på en farve gemmer
// den med det samme, og dialogen lukker, når den er gemt.
export function CoverColorDialog({
  id,
  cover,
  onClose,
}: {
  id: string;
  cover: BookCoverColor;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const update = useUpdateBookCover();
  const chosen = update.isPending ? update.variables.coverColor : cover;

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const choose = (coverColor: BookCoverColor) => {
    if (coverColor === cover) return ref.current?.close();
    update.mutate({ id, coverColor }, { onSuccess: () => ref.current?.close() });
  };

  return (
    <dialog
      ref={ref}
      className="modal modal-bottom sm:modal-middle"
      aria-labelledby="cover-color-title"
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
        <h2 id="cover-color-title" className="text-22 font-bold leading-tight">
          {t('books.color.title')}
        </h2>
        <p className="sv-muted mt-1 text-15">{t('books.color.hint')}</p>
        <div role="radiogroup" aria-labelledby="cover-color-title" className="mt-5 grid grid-cols-3 gap-2">
          {BookCoverColorSchema.options.map((color) => (
            <label
              key={color}
              className="relative flex cursor-pointer flex-col items-center gap-2.5 rounded-[18px] p-3 has-checked:bg-base-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
            >
              <input
                type="radio"
                name="cover-color"
                checked={chosen === color}
                onChange={() => choose(color)}
                className="absolute size-px opacity-0"
              />
              <span
                aria-hidden
                className={`flex h-[92px] w-16 items-end rounded-[2px_6px_6px_2px] border-l-4 p-2 sv-cover-${color}`}
              >
                <span className="flex gap-[3px]">
                  <span className="size-1 rounded-full bg-(--sv-dot-1)" />
                  <span className="size-1 rounded-full bg-(--sv-dot-2)" />
                </span>
              </span>
              <span className={`flex items-center gap-1 text-15 ${chosen === color ? 'font-bold' : 'font-medium'}`}>
                {chosen === color && <CheckIcon className="size-4 shrink-0" />}
                {t(`books.color.${color}`)}
              </span>
            </label>
          ))}
        </div>
        {update.isError && (
          <p role="alert" className="mt-3 font-medium text-error">
            {t('books.color.error')}
          </p>
        )}
        <div className="modal-action mt-6">
          <button type="button" onClick={() => ref.current?.close()} className="btn btn-lg btn-ghost">
            {t('books.color.close')}
          </button>
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('books.color.close')}</button>
      </form>
    </dialog>
  );
}
