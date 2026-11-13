import type { Gift } from '@storvify/shared';
import { useI18n } from '../../i18n/i18n';
import { formatDay, formatMoment, formatTime } from '../../lib/format-day';

/** Farven på mærket med en gaves status. */
export const GIFT_BADGE: Record<Gift['status'], string> = {
  scheduled: 'bg-base-300',
  sent: 'bg-secondary text-secondary-content',
  redeemed: 'border border-base-300',
  expired: 'border border-base-300 sv-muted',
};

/** Hvor gaven står, i én linje: sendes, sendt, klar til print, indløst eller udløbet. */
export function giftStatusLine(gift: Gift, locale: string, t: ReturnType<typeof useI18n>['t']): string {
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
  }
}
