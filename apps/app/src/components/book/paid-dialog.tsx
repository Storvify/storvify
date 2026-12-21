import { queryKeys, useBookSample } from '@storvify/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useI18n } from '../../i18n/i18n';
import { CheckIcon, ClockIcon, PencilIcon } from '../icons';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';

// Webhooken kommer normalt på få sekunder. Er bogen ikke betalt efter
// SLOW_MS, siger dialogen det, så ingen står og venter uden at vide hvorfor.
const SLOW_MS = 30_000;
// Når bogen er betalt, lukker dialogen selv efter CLOSE_MS, og overblikket
// bag den viser skrivningen.
const CLOSE_MS = 6_000;

/**
 * Tak for købet, oven på overblikket (pages/book/story.tsx), når man kommer
 * tilbage fra Stripe (?paid=1). Trinene får først flueben, når webhooken har
 * markeret bogen betalt. Dialogen kan altid lukkes, så ingen sidder fast i en
 * ventetid; overblikket bag den viser, hvor langt bogen er.
 */
export function PaidDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const sample = useBookSample(id, { awaitingPayment: true });
  const paid = sample.data?.paid ?? false;
  const queryClient = useQueryClient();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  // Kan smagsprøven ikke hentes (fx en bog fra en anden konto), er der intet
  // at vente på. Overblikket viser selv fejlen.
  useEffect(() => {
    if (sample.error) ref.current?.close();
  }, [sample.error]);

  useEffect(() => {
    if (paid) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [paid]);

  // Betalt: bogens trin skifter til skrivningen, og dialogen lukker selv.
  useEffect(() => {
    if (!paid) return;
    void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
    const timer = setTimeout(() => ref.current?.close(), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [paid, id, queryClient]);

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="paid-title" onClose={onClose}>
      <motion.div {...drag.sheet} className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8">
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="paid-title" className="sv-display text-[28px] leading-tight">
          {t('sample.thanksTitle')}
        </h2>
        <ul className="mt-5 flex flex-col gap-3" role="status">
          <Step done={paid}>{t('sample.received')}</Step>
          <Step done={paid}>{t('sample.receiptSent')}</Step>
          <Step done={paid}>{t('sample.writingStarted')}</Step>
        </ul>
        {slow && !paid && (
          <div className="mt-5 rounded-2xl border border-base-300 bg-base-200 p-4">
            <p className="flex items-center gap-3 font-medium">
              <ClockIcon className="size-5 shrink-0" />
              {t('sample.slowTitle')}
            </p>
            <p className="mt-1 pl-8 text-[15px] leading-relaxed sv-muted">{t('sample.slowLead')}</p>
            <Link
              to="/"
              className="btn ml-8 mt-3 rounded-full border-0 bg-base-100 px-5 text-[15px] font-medium hover:bg-base-300"
            >
              {t('nav.toLibrary')}
            </Link>
          </div>
        )}
        {paid && (
          <div className="modal-action mt-6">
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="btn btn-primary btn-lg relative isolate overflow-hidden font-bold max-sm:w-full"
            >
              {/* Fyldningen løber over knappen, til dialogen selv lukker. */}
              <span
                aria-hidden
                className="sv-countdown absolute inset-0 -z-10 bg-primary-content/15"
                style={{ '--sv-countdown': `${CLOSE_MS}ms` } as CSSProperties}
              />
              <PencilIcon className="size-5" />
              {t('sample.follow')}
            </button>
          </div>
        )}
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('sample.follow')}</button>
      </form>
    </dialog>
  );
}

function Step({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      {done ? (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
          <CheckIcon className="size-4" />
        </span>
      ) : (
        <span className="flex size-7 shrink-0 items-center justify-center">
          <span className="loading loading-spinner loading-sm" />
        </span>
      )}
      {children}
    </li>
  );
}
