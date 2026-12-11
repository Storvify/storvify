import { giftToday, type ReceivedGift } from '@storvify/shared';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useI18n } from '../../i18n/i18n';
import { formatDay } from '../../lib/format-day';
import { newBookPath } from '../../lib/paths';
import { formatPrice } from '../../lib/price';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { Spaced } from '../ui/spaced';
import { GIFT_PLUM, GiftCard } from './gift-card';

// Et gavekort, man har fået og indløst (docs/DOMAIN.md, "Gavekort"): hvem det
// er fra, og hvad der er tilbage til en bog. Et tryk viser kortet og hilsenen
// i en modal, ikke på en side for sig.

function ReceivedLine({ gift }: { gift: ReceivedGift }) {
  const { locale, t } = useI18n();
  const date = formatDay(gift.expiresOn, locale);
  if (gift.expiresOn < giftToday()) return <>{t('gifts.row.expired', { date })}</>;
  if (!gift.left) return <>{t('gifts.receivedUsed')}</>;
  return (
    <Spaced>
      {t('gifts.receivedLeft', { price: formatPrice(gift.left, locale) })}
      {t('gifts.receivedValid', { date })}
    </Spaced>
  );
}

/** Rækken i listen på mobil. */
export function ReceivedGiftRow({ gift }: { gift: ReceivedGift }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex cursor-pointer items-center gap-4 border-t border-base-300 py-3.5 text-left transition-colors hover:bg-base-200 focus-visible:bg-base-200"
      >
        <span
          aria-hidden="true"
          className="flex h-[45px] w-[72px] shrink-0 items-end gap-[3px] rounded-lg p-[7px]"
          style={{ background: GIFT_PLUM }}
        >
          <span className="size-1.5 rounded-full bg-[#ffb3ac]" />
          <span className="size-1 rounded-full bg-[#ffb3ac] opacity-65" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-17 leading-snug font-bold">
            {t('gifts.from', { name: gift.fromName })}
          </span>
          <span className="sv-muted text-15">
            <ReceivedLine gift={gift} />
          </span>
        </span>
      </button>
      {open && <ReceivedGiftDialog gift={gift} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Samme gave som et lille gavekort, til gitteret på store skærme. */
export function ReceivedGiftTile({ gift }: { gift: ReceivedGift }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex cursor-pointer flex-col gap-4 rounded-box bg-base-200 p-4 text-left"
      >
        <GiftCard
          recipientName={gift.recipientName}
          fromName={gift.fromName}
          state="redeemed"
          size="lg"
          still
        />
        <span className="flex min-w-0 flex-col px-1 pb-1">
          <span className="truncate text-17 leading-snug font-bold group-hover:underline">
            {t('gifts.from', { name: gift.fromName })}
          </span>
          <span className="sv-muted text-15">
            <ReceivedLine gift={gift} />
          </span>
        </span>
      </button>
      {open && <ReceivedGiftDialog gift={gift} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * Gavekortet stort, med koden og hilsenen, og hvad der er tilbage. Er der
 * kredit tilbage, kan man begynde en bog herfra.
 */
function ReceivedGiftDialog({ gift, onClose }: { gift: ReceivedGift; onClose: () => void }) {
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
      aria-labelledby="received-gift-title"
      onClose={onClose}
    >
      <motion.section
        {...drag.sheet}
        className="modal-box flex flex-col gap-5 bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-xl sm:p-8"
      >
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 -mb-5 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="received-gift-title" className="text-22 font-bold leading-tight">
          {t('gifts.from', { name: gift.fromName })}
        </h2>
        <GiftCard
          recipientName={gift.recipientName}
          fromName={gift.fromName}
          code={gift.code}
          state="redeemed"
          size="lg"
          still
        />
        {gift.message && <p className="text-19 italic">“{gift.message}”</p>}
        <p className="sv-muted">
          <ReceivedLine gift={gift} />
        </p>
        <div className="modal-action mt-1 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="btn btn-lg btn-ghost"
          >
            {t('gifts.close')}
          </button>
          {/* Kun når der er kredit tilbage, som stadig kan bruges. */}
          {gift.left && gift.expiresOn >= giftToday() && (
            <Link to={newBookPath()} className="btn btn-lg btn-primary font-bold">
              {t('giftRedeem.start')}
            </Link>
          )}
        </div>
      </motion.section>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('gifts.close')}</button>
      </form>
    </dialog>
  );
}
