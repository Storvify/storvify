import type { Gift } from '@storvify/shared';
import { Link } from 'react-router';
import { useI18n, type Translate } from '../../i18n/i18n';
import { formatDay, formatMoment, formatTime } from '../../lib/format-day';
import { GIFT_PLUM, GiftCard } from './gift-card';
import { giftPath } from '../../lib/paths';

/** Farven på mærket med en gaves status. */
export const GIFT_BADGE: Record<Gift['status'], string> = {
  scheduled: 'bg-base-300',
  sent: 'bg-secondary text-secondary-content',
  redeemed: 'border border-base-300',
  expired: 'border border-base-300 sv-muted',
  cancelled: 'border border-base-300 sv-muted',
};

/** Hvor gaven står, i én linje: sendes, sendt, klar til print, indløst eller udløbet. */
export function giftStatusLine(gift: Gift, locale: string, t: Translate): string {
  switch (gift.status) {
    case 'scheduled':
      return t('gifts.row.scheduled', {
        date: formatDay(gift.deliverOn, locale),
        time: formatTime(gift.deliverTime, locale),
      });
    case 'sent':
      if (gift.delivery === 'print') return t('gifts.row.print');
      return t('gifts.row.sent', { date: gift.sentAt ? formatMoment(gift.sentAt, locale) : formatDay(gift.deliverOn, locale) });
    case 'redeemed':
      return t('gifts.row.redeemed', { date: formatMoment(gift.redeemedAt ?? gift.paidAt, locale) });
    case 'expired':
      return t('gifts.row.expired', { date: formatDay(gift.expiresOn, locale) });
    case 'cancelled':
      return t('gifts.row.cancelled');
  }
}

/** En gave i listen "Gavekort du har givet". Hele rækken åbner gaven. */
export function GiftRow({ gift }: { gift: Gift }) {
  const { locale, t } = useI18n();
  return (
    <Link
      to={giftPath(gift.id)}
      className="flex items-center gap-4 border-t border-base-300 py-3.5 transition-colors hover:bg-base-200 focus-visible:bg-base-200"
    >
      <span aria-hidden="true" className="flex h-[45px] w-[72px] shrink-0 items-end gap-[3px] rounded-lg p-[7px]" style={{ background: GIFT_PLUM }}>
        <span className="size-1.5 rounded-full bg-[#ffb3ac]" />
        <span className="size-1 rounded-full bg-[#ffb3ac] opacity-65" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-17 leading-snug font-bold">{t('gifts.to', { name: gift.recipientName })}</span>
        <span className="sv-muted text-15">{giftStatusLine(gift, locale, t)}</span>
      </span>
      <span className={`shrink-0 rounded-full px-3 py-0.5 text-13 font-medium ${GIFT_BADGE[gift.status]}`}>
        {t(`gifts.state.${gift.status}`)}
      </span>
    </Link>
  );
}

/** Samme gave som et lille gavekort, til gitteret på store skærme. Hele kortet åbner gaven. */
export function GiftTile({ gift }: { gift: Gift }) {
  const { locale, t } = useI18n();
  return (
    <Link to={giftPath(gift.id)} className="group flex flex-col gap-4 rounded-box bg-base-200 p-4">
      <GiftCard
        recipientName={gift.recipientName}
        fromName={gift.fromName}
        state={gift.status === 'redeemed' ? 'redeemed' : 'active'}
        size="lg"
        still
      />
      <span className="flex items-center gap-3 px-1 pb-1">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-17 leading-snug font-bold group-hover:underline">
            {t('gifts.to', { name: gift.recipientName })}
          </span>
          <span className="sv-muted text-15">{giftStatusLine(gift, locale, t)}</span>
        </span>
        <span
          className={`shrink-0 rounded-full px-3 py-0.5 text-13 font-medium ${GIFT_BADGE[gift.status]}`}
        >
          {t(`gifts.state.${gift.status}`)}
        </span>
      </span>
    </Link>
  );
}
