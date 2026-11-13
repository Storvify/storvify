import { useGifts, useOrders } from '@storvify/api-client';
import type { BookPrice } from '@storvify/shared';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { GIFT_PLUM } from '../../components/gifts/gift-card';
import { GIFT_BADGE } from '../../components/gifts/gift-row';
import { BookOpenIcon } from '../../components/icons';
import { useI18n } from '../../i18n/i18n';
import { formatMoment } from '../../lib/format-day';
import { formatPrice } from '../../lib/price';

interface Row {
  key: string;
  // Null: købet kan ikke åbnes (bogen er slettet).
  to: string | null;
  thumb: ReactNode;
  title: string;
  paid: BookPrice;
  paidAt: string;
  badge: string;
  badgeClass: string;
}

const THUMB = 'flex h-[45px] w-[72px] shrink-0 rounded-lg';

// "Ordrer og gaver": alt, brugeren har købt, i én liste med det nyeste øverst.
// Bøgerne kommer fra /orders og gavekortene fra /gifts; beløbet er det, Stripe
// opkrævede. En række åbner bogen eller gavens side.
export function Orders() {
  const { locale, t } = useI18n();
  const { data: orders } = useOrders();
  const { data: gifts } = useGifts();

  const rows: Row[] | null =
    orders && gifts
      ? [
          ...orders.orders.map((order) => ({
            key: order.id,
            to: order.bookId && `/books/${order.bookId}`,
            thumb: (
              <span aria-hidden="true" className={`${THUMB} items-center justify-center bg-base-200`}>
                <BookOpenIcon className="size-5" />
              </span>
            ),
            title: order.title,
            paid: order.paid,
            paidAt: order.paidAt,
            badge: t('orders.paid'),
            badgeClass: 'border border-base-300',
          })),
          ...gifts.gifts.map((gift) => ({
            key: gift.id,
            to: `/gifts/${gift.id}`,
            thumb: (
              <span
                aria-hidden="true"
                className={`${THUMB} items-end gap-[3px] p-[7px]`}
                style={{ background: GIFT_PLUM }}
              >
                <span className="size-1.5 rounded-full bg-[#ffb3ac]" />
                <span className="size-1 rounded-full bg-[#ffb3ac] opacity-65" />
              </span>
            ),
            title: t('orders.giftTo', { name: gift.recipientName }),
            paid: gift.paid,
            paidAt: gift.paidAt,
            badge: t(`gifts.state.${gift.status}`),
            badgeClass: GIFT_BADGE[gift.status],
          })),
        ].sort((a, b) => b.paidAt.localeCompare(a.paidAt))
      : null;

  return (
    <div className="flex flex-col gap-8 md:gap-10">
      <div className="flex flex-col gap-2">
        <h1 className="sv-display text-34 leading-tight md:text-5xl">{t('account.orders')}</h1>
        <p className="sv-muted text-19">{t('orders.lead')}</p>
      </div>
      {rows && (
        <div className="flex flex-col border-b border-base-300">
          {rows.length === 0 && (
            <p className="sv-muted border-t border-base-300 py-3.5 text-17">{t('orders.none')}</p>
          )}
          {rows.map((row) => {
            const className = 'flex items-center gap-4 border-t border-base-300 py-3.5';
            const content = (
              <>
                {row.thumb}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-17 leading-snug font-bold">{row.title}</span>
                  <span className="sv-muted text-15">
                    {t('orders.bought', { date: formatMoment(row.paidAt, locale) })}
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-3 py-0.5 text-13 font-medium max-sm:hidden ${row.badgeClass}`}
                >
                  {row.badge}
                </span>
                {row.paid && (
                  <span className="w-20 shrink-0 text-right text-17 font-bold">
                    {formatPrice(row.paid, locale)}
                  </span>
                )}
              </>
            );
            return row.to ? (
              <Link
                key={row.key}
                to={row.to}
                className={`${className} transition-colors hover:bg-base-200 focus-visible:bg-base-200`}
              >
                {content}
              </Link>
            ) : (
              <div key={row.key} className={className}>
                {content}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
