import { useEffect, useId, useRef, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { useI18n } from '../../i18n/i18n';
import { XIcon } from '../icons';
import { markGuideSeen } from '../../lib/guide-seen';

export type HelpItem = { key: string; icon: ReactNode; title: string; text: string };

// Et hjælpeark til en side: en titel og en liste med et lille billede og en
// forklaring pr. punkt. Et bundark på mobil og en dialog midt på skærmen fra sm.
// Escape, klik udenfor, krydset og "Forstået" lukker det, og onClose kaldes.
// Med seenKey huskes det på enheden, at arket er lukket (se lib/guide-seen.ts).
export function HelpSheet({
  open,
  onClose,
  title,
  items,
  seenKey,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  items: HelpItem[];
  seenKey?: string;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const drag = useDragToClose(() => ref.current?.close());

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="modal modal-bottom sm:modal-middle"
      aria-labelledby={titleId}
      onClose={() => {
        if (seenKey) markGuideSeen(seenKey);
        onClose();
      }}
    >
      <motion.div
        {...drag.sheet}
        className="modal-box flex max-h-[90dvh] flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-lg sm:p-8"
      >
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-4 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="sv-display text-[26px] leading-tight">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={t('guide.close')}
            className="btn btn-ghost btn-circle -mt-1 -mr-2"
          >
            <XIcon className="size-5" />
          </button>
        </div>
        <ul className="mt-5 flex flex-col gap-5 overflow-y-auto">
          {items.map((item) => (
            <li key={item.key} className="flex gap-4">
              <span aria-hidden className="flex w-14 shrink-0 justify-center pt-0.5">
                {item.icon}
              </span>
              <span>
                <span className="block text-[17px] font-bold">{item.title}</span>
                <span className="mt-0.5 block text-[16px] leading-relaxed sv-muted">{item.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="btn btn-primary btn-lg mt-7 rounded-full text-lg font-medium"
        >
          {t('help.done')}
        </button>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('guide.close')}</button>
      </form>
    </dialog>
  );
}

// Den lille bjælke, der står for bogens fremskridt i hjælpearkene.
export function HelpBookIcon() {
  return (
    <span className="flex h-6 w-9 items-center rounded-md bg-primary px-1.5">
      <span className="block h-1 w-full rounded-full bg-primary-content/30">
        <span className="block h-full w-1/3 rounded-full bg-primary-content" />
      </span>
    </span>
  );
}
