import { useOrders } from '@storvify/api-client';
import { formatOrderNumber, formatPrice, type Order } from '@storvify/shared';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { GIFT_FRONT } from '../../components/gifts/gift-card';
import { GiftCodeDialog } from '../../components/gifts/gift-code-dialog';
import { GIFT_BADGE } from '../../components/gifts/gift-row';
import {
  BookOpenIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  GiftIcon,
} from '../../components/icons';
import { useI18n, type Key, type Translate } from '../../i18n/i18n';
import { Spaced } from '../../components/ui/spaced';
import { formatMoment } from '../../lib/format-day';
import { OrderDetail } from './order-detail';
import { orderPath } from '../../lib/paths';

// Flere end det her på én side, og listen bliver lang at scanne. 8 fylder en
// skærm, uden at man skal scrolle langt forbi panelet.
const PER_PAGE = 8;

const FILTERS = [
  { kind: null, label: 'orders.all' },
  { kind: 'gift', label: 'orders.gifts' },
  { kind: 'book', label: 'orders.books' },
] as const satisfies { kind: Order['kind'] | null; label: Key }[];

/** Titlen på et køb: "Gavekort til Karen", "Bog: Mormors gård" eller "Slettet bog". */
function orderTitle(order: Order, t: Translate): string {
  if (order.kind === 'gift') return t('orders.giftTitle', { name: order.gift.recipientName });
  return order.book.title ? t('orders.bookTitle', { title: order.book.title }) : t('orders.deletedBook');
}

/** Prisen, som Stripe opkrævede den. Ældre køb kan mangle beløbet. */
export function orderPrice(order: Order, locale: string): string | null {
  return order.amount === null || !order.currency
    ? null
    : formatPrice({ amount: order.amount, currency: order.currency }, locale);
}

/** Mærket med købets status: gavens status, eller Betalt for en bog. */
export function OrderBadge({ order }: { order: Order }) {
  const { t } = useI18n();
  const [className, label] =
    order.kind === 'gift'
      ? [GIFT_BADGE[order.gift.status], t(`gifts.state.${order.gift.status}`)]
      : ['bg-base-300', t('orders.paid')];
  return (
    <span
      className={`shrink-0 rounded-full px-3 py-0.5 text-13 font-medium whitespace-nowrap ${className}`}
    >
      {label}
    </span>
  );
}

/** Det lille billede af et køb: gavekortets forside eller en bog. */
export function OrderThumb({ order, className }: { order: Order; className: string }) {
  return order.kind === 'gift' ? (
    <span
      aria-hidden="true"
      className={`shrink-0 rounded-lg ${className}`}
      style={{ background: GIFT_FRONT }}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-lg bg-base-300 ${className}`}
    >
      <BookOpenIcon className="size-5" />
    </span>
  );
}

const EXAMPLE_STEPS = [
  ['orders.empty.paid', 'orders.empty.paidText'],
  ['orders.empty.sent', 'orders.empty.sentText'],
  ['orders.empty.opened', 'orders.empty.openedText'],
  ['orders.empty.redeemed', 'orders.empty.redeemedText'],
] as const satisfies [Key, Key][];

// Siden uden køb (designet "Tom side 3 - Forsmag"): et stiplet eksempel på en
// ordre med forløb, så man forstår siden før første køb.
function OrdersEmpty() {
  const { t } = useI18n();
  const [redeeming, setRedeeming] = useState(false);
  return (
    <section
      aria-labelledby="orders-empty"
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-16 lg:pt-4 xl:grid-cols-[minmax(0,1fr)_560px]"
    >
      <div className="flex max-w-[440px] flex-col gap-5">
        <h2 id="orders-empty" className="sv-display text-28 leading-tight md:text-4xl">
          {t('orders.none')}
        </h2>
        <p className="sv-muted text-17 md:text-lg">{t('orders.empty.text')}</p>
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <Link to="/gifts/new" className="btn btn-primary h-14 gap-2.5 rounded-full px-8 text-17 font-bold">
            <GiftIcon className="size-5" />
            {t('orders.empty.give')}
          </Link>
          <Link
            to="/"
            className="btn h-11 gap-2 rounded-full border-0 bg-base-200 px-[18px] text-15 font-bold hover:bg-base-300"
          >
            <BookOpenIcon className="size-[18px]" />
            {t('orders.empty.library')}
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setRedeeming(true)}
          className="flex min-h-11 cursor-pointer items-center gap-2 self-start text-base font-bold underline underline-offset-[3px]"
        >
          <GiftIcon className="size-[18px]" />
          {t('orders.empty.redeem')}
        </button>
        {redeeming && <GiftCodeDialog onClose={() => setRedeeming(false)} />}
      </div>

      <div
        role="img"
        aria-label={t('orders.empty.exampleLabel')}
        className="flex flex-col gap-[22px] rounded-3xl border border-dashed border-base-300 p-5 md:p-7"
      >
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="h-[60px] w-24 shrink-0 rounded-lg opacity-35"
            style={{ background: GIFT_FRONT }}
          />
          <span aria-hidden="true" className="flex flex-1 flex-col gap-2.5">
            <span className="block h-3 w-3/5 rounded-full bg-base-300" />
            <span className="block h-3 w-2/5 rounded-full bg-base-300" />
          </span>
          <span className="sv-muted rounded-full border border-dashed border-base-300 px-3 py-0.5 text-13">
            {t('orders.empty.example')}
          </span>
        </div>
        <ol className="flex flex-col">
          {EXAMPLE_STEPS.map(([title, text], index) => (
            <li key={title} className="relative grid grid-cols-[28px_minmax(0,1fr)] gap-3.5 pb-5 last:pb-0">
              {index < EXAMPLE_STEPS.length - 1 && (
                <span aria-hidden="true" className="absolute top-8 bottom-1 left-[13px] w-0.5 bg-base-300" />
              )}
              <span aria-hidden="true" className="size-7 rounded-full border-2 border-dashed border-base-300" />
              <span className="sv-muted flex flex-col pt-0.5">
                <span className="text-17 leading-snug font-bold">{t(title)}</span>
                <span className="text-15 leading-normal">{t(text)}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// Ordrer og gaver (designet "Ordrer og gaver - historik"): alle betalte køb
// med faner. Fra lg og op står den valgte ordre i et panel ved siden af
// listen; ellers er /orders/:id sin egen side.
export function Orders() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { locale, t } = useI18n();
  const { data } = useOrders();
  if (!data) return null;

  const kind = params.get('type');
  const shown = data.orders.filter((order) => !kind || order.kind === kind);
  // Uden valgt ordre viser panelet den øverste.
  const selected =
    shown.find((order) => order.id === id) ??
    (id ? data.orders.find((order) => order.id === id) : shown[0]);
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const page = Math.min(Math.max(1, Number(params.get('side')) || 1), pages);
  const visible = shown.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const goTo = (next: number) => {
    const copy = new URLSearchParams(params);
    if (next > 1) copy.set('side', String(next));
    else copy.delete('side');
    setParams(copy);
  };
  const query = params.toString() ? `?${params.toString()}` : '';

  return (
    <div className="flex flex-col gap-7">
      {id && (
        <Link
          to={`/orders${query}`}
          className="-mt-3 -ml-1.5 flex min-h-11 items-center gap-1 self-start text-base font-bold lg:hidden"
        >
          <ChevronLeftIcon className="size-[22px]" />
          {t('account.orders')}
        </Link>
      )}
      {/* Panelet står øverst, ved siden af overskriften, og følger med ned. */}
      {/* Uden ordrer er der intet panel, og den tomme side får hele bredden. */}
      <div
        className={`grid grid-cols-[minmax(0,1fr)] items-start gap-x-8 gap-y-7 ${selected ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] xl:grid-cols-[minmax(0,1fr)_560px]' : ''}`}
      >
        <div className="flex min-w-0 flex-col gap-7">
          <div className={`flex-col gap-2.5 ${id ? 'hidden lg:flex' : 'flex'}`}>
            <nav
              aria-label={t('orders.breadcrumb')}
              className="sv-muted hidden items-center gap-1.5 text-15 md:flex"
            >
              <span>{t('account.section')}</span>
              <ChevronRightIcon className="size-4" />
              <span aria-current="page" className="text-base-content">
                {t('account.orders')}
              </span>
            </nav>
            <h1 className="sv-display text-34 leading-tight md:text-5xl">{t('account.orders')}</h1>
            {data.orders.length > 0 && (
              <p className="sv-muted text-lg md:text-xl">{t('orders.lead')}</p>
            )}
          </div>

          {data.orders.length === 0 ? (
            <OrdersEmpty />
          ) : (
            <>
              <div
                role="group"
                aria-label={t('orders.filter')}
                className={`flex-wrap gap-2 ${id ? 'hidden lg:flex' : 'flex'}`}
              >
                {FILTERS.map((filter) => {
                  const active = kind === filter.kind;
                  const count = data.orders.filter(
                    (order) => !filter.kind || order.kind === filter.kind,
                  ).length;
                  return (
                    <button
                      key={filter.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setParams(filter.kind ? { type: filter.kind } : {})}
                      className={`btn h-11 rounded-full px-[18px] text-base font-bold ${active ? 'btn-primary' : 'border-0 bg-base-200 hover:bg-base-300'}`}
                    >
                      {t(filter.label)} <span className="font-medium opacity-75">{count}</span>
                    </button>
                  );
                })}
              </div>

              <section
                aria-label={t('orders.list')}
                className={`flex-col gap-1 ${id ? 'hidden lg:flex' : 'flex'}`}
              >
                {shown.length === 0 && (
                  <p className="sv-muted py-3.5 text-17">{t('orders.noneFiltered')}</p>
                )}
                {visible.map((order) => {
                  const price = orderPrice(order, locale);
                  const current = order.id === selected?.id;
                  return (
                    <Link
                      key={order.id}
                      to={`${orderPath(order.id)}${query}`}
                      aria-current={current ? 'true' : undefined}
                      className={`flex items-center gap-4 rounded-2xl p-3 transition-colors hover:bg-base-200 md:gap-[18px] md:p-4 ${current ? 'lg:bg-base-200' : ''}`}
                    >
                      <OrderThumb order={order} className="h-[45px] w-[72px] md:h-[50px] md:w-20" />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-17 leading-snug font-bold md:text-lg">
                          {orderTitle(order, t)}
                        </span>
                        <Spaced className="sv-muted text-15">
                          {t('orders.number', { number: formatOrderNumber(order.number) })}
                          {t('orders.bought', { date: formatMoment(order.paidAt, locale) })}
                        </Spaced>
                      </span>
                      <span className="flex flex-col items-end gap-1.5">
                        <OrderBadge order={order} />
                        {price && <span className="text-15 tabular-nums">{price}</span>}
                        {order.refunded > 0 && <span className="sv-muted text-13">{t('orders.refunded')}</span>}
                      </span>
                    </Link>
                  );
                })}
                {pages > 1 && (
                  <nav
                    aria-label={t('orders.pages')}
                    className="mt-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      disabled={page === 1}
                      onClick={() => goTo(page - 1)}
                      className="btn border-0 bg-base-200 hover:bg-base-300 h-11 rounded-full px-4 text-15 font-bold"
                    >
                      <ChevronLeftIcon className="size-[18px]" />
                      {t('orders.prev')}
                    </button>
                    <span className="sv-muted text-15">
                      {t('orders.page', { page, total: pages })}
                    </span>
                    <button
                      type="button"
                      disabled={page === pages}
                      onClick={() => goTo(page + 1)}
                      className="btn border-0 bg-base-200 hover:bg-base-300 h-11 rounded-full px-4 text-15 font-bold"
                    >
                      {t('orders.next')}
                      <ChevronRightIcon className="size-[18px]" />
                    </button>
                  </nav>
                )}
              </section>
            </>
          )}
        </div>
        {selected && (
          <div
            className={`lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto ${id ? 'block' : 'hidden'}`}
          >
            {/* Panelet følger med ned, og scroller for sig selv, hvis det er højere end skærmen. */}
            {/* key: en åben formular lukkes, når en anden ordre vælges. */}
            <OrderDetail key={selected.id} order={selected} />
          </div>
        )}
      </div>
    </div>
  );
}
