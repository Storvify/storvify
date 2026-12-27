import {
  canEditGreeting,
  formatGiftCode,
  formatOrderNumber,
  formatPrice,
  type Gift,
  type Order,
} from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useState, type ReactNode } from 'react';
import { Link, useOutletContext } from 'react-router';
import { DeliveryEditor } from '../../components/gifts/delivery-editor';
import { GiftPrint } from '../../components/gifts/gift-print';
import { GreetingEditor } from '../../components/gifts/greeting-editor';
import { BookOpenIcon, CheckIcon, ChevronRightIcon, DownloadIcon, PencilIcon, ReceiptIcon, UserIcon } from '../../components/icons';
import { useI18n, type Translate } from '../../i18n/i18n';
import { Spaced } from '../../components/ui/spaced';
import type { OrderOrigin } from '../../lib/order-origin';
import { formatDay, formatMoment, formatMomentTime, formatTime } from '../../lib/format-day';
import { OrderBadge, orderPrice, OrderThumb } from './orders';
import { bookPath, giftPath } from '../../lib/paths';

type Step = { title: string; text?: ReactNode; done: boolean };

/** Et tidspunkt (ISO) som "2. november 2026 kl. 14.32", i dansk tid. */
function useMoment() {
  const { locale, t } = useI18n();
  return (iso: string) => t('orders.moment', { date: formatMoment(iso, locale), time: formatMomentTime(iso, locale) });
}

/** Gavens vej fra køb til indløsning. Trin, der ikke er nået, er "Kommer". */
function giftSteps(gift: Gift, email: string | undefined, method: string | null, moment: (iso: string) => string, t: Translate, locale: string): Step[] {
  const paid = moment(gift.paidAt);
  const steps: Step[] = [
    { title: t('orders.step.paid'), text: <Spaced>{paid}{method}</Spaced>, done: true },
    { title: t('orders.step.receipt'), text: email && t('orders.step.receiptTo', { email }), done: true },
  ];
  if (gift.delivery === 'print') {
    steps.push({ title: t('orders.step.print'), text: t('orders.step.printText'), done: true });
  } else if (gift.sentAt) {
    steps.push({
      title: t('orders.step.sent'),
      text: t('orders.step.sentText', {
        date: formatMoment(gift.sentAt, locale),
        time: formatMomentTime(gift.sentAt, locale),
        email: gift.recipientEmail ?? '',
      }),
      done: true,
    });
  } else {
    steps.push({
      title: t('orders.step.scheduled'),
      text: t('orders.step.scheduledText', {
        date: formatDay(gift.deliverOn, locale),
        time: formatTime(gift.deliverTime, locale),
        email: gift.recipientEmail ?? '',
      }),
      done: false,
    });
  }
  steps.push({
    title: t('orders.step.opened', { name: gift.recipientName }),
    text: gift.openedAt ? moment(gift.openedAt) : undefined,
    done: gift.openedAt !== null,
  });
  if (gift.status === 'cancelled') {
    steps.push({ title: t('orders.step.cancelled'), text: t('gifts.row.cancelled'), done: true });
  } else if (gift.status === 'expired') {
    steps.push({ title: t('orders.step.expired'), text: formatDay(gift.expiresOn, locale), done: true });
  } else {
    steps.push({
      title: t('orders.step.redeemed'),
      text: gift.redeemedAt ? moment(gift.redeemedAt) : undefined,
      done: gift.redeemedAt !== null,
    });
  }
  return steps;
}

function Timeline({ steps }: { steps: Step[] }) {
  const { t } = useI18n();
  // Det første trin, der ikke er nået, er det, gaven venter på nu.
  const now = steps.findIndex((step) => !step.done);
  return (
    <ol>
      {steps.map((step, index) => {
        const state = step.done ? 'done' : index === now ? 'now' : 'next';
        const last = index === steps.length - 1;
        return (
          <li key={step.title} className={`relative grid grid-cols-[28px_minmax(0,1fr)] gap-3.5 ${last ? '' : 'pb-[22px]'}`}>
            {!last && (
              <span
                aria-hidden="true"
                className={`absolute top-8 bottom-1 left-[13px] w-0.5 rounded-sm ${step.done && steps[index + 1]?.done ? 'bg-base-content' : 'bg-base-300'}`}
              />
            )}
            {state === 'done' ? (
              <span className="flex size-7 items-center justify-center rounded-full bg-base-content text-base-100">
                <CheckIcon className="size-4" />
              </span>
            ) : state === 'now' ? (
              <span className="flex size-7 items-center justify-center rounded-full border-2 border-secondary bg-base-100">
                <span className="size-2.5 rounded-full bg-secondary" />
              </span>
            ) : (
              <span className="size-7 rounded-full border border-base-300 bg-base-100" />
            )}
            <div className="flex flex-col gap-0.5 pt-0.5">
              <span className={`text-17 leading-snug font-bold ${state === 'next' ? 'sv-muted' : ''}`}>
                <span className="sr-only">
                  {t(state === 'done' ? 'orders.stepDone' : state === 'now' ? 'orders.stepNow' : 'orders.stepNext')}{' '}
                </span>
                {step.title}
              </span>
              {step.text && <span className="sv-muted text-15">{step.text}</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[100px_minmax(0,1fr)] gap-4 border-t border-base-300 py-3 md:grid-cols-[120px_minmax(0,1fr)]">
      <dt className="sv-muted text-15">{label}</dt>
      <dd className="text-base">{children}</dd>
    </div>
  );
}

// Handlingerne er fliser med ikonet over teksten, så de står pænt på række i
// alle bredder: gitteret laver så mange kolonner, der er plads til, og en lang
// tekst brydes i fliser i stedet for at presse knapperne.
const actionClass =
  'flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-base-300 px-2 py-3 text-center text-15 leading-tight font-bold transition-colors hover:bg-base-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/** En ordre: forløbet, detaljerne og det, køberen kan gøre ved den. */
export function OrderDetail({ order }: { order: Order }) {
  const { locale, t } = useI18n();
  const session = useOutletContext<Session>();
  const moment = useMoment();
  const [editing, setEditing] = useState<'delivery' | 'greeting' | null>(null);
  const toggle = (form: 'delivery' | 'greeting') => setEditing((open) => (open === form ? null : form));
  const gift = order.kind === 'gift' ? order.gift : null;
  const number = formatOrderNumber(order.number);
  const price = orderPrice(order, locale);
  const method =
    order.paymentMethod === 'card' || order.paymentMethod === 'mobilepay'
      ? t(`orders.method.${order.paymentMethod}`)
      : order.paymentMethod;
  const steps = gift
    ? giftSteps(gift, session.user.email, method, moment, t, locale)
    : [{ title: t('orders.step.paid'), text: <Spaced>{moment(order.paidAt)}{method}</Spaced>, done: true }];
  const canMove = gift?.status === 'scheduled';
  const canGreet = gift ? canEditGreeting(gift) : false;

  return (
    <article aria-labelledby="order-title" className="flex flex-col gap-8 lg:rounded-3xl lg:border lg:border-base-300 lg:p-8">
      <div className="flex items-start gap-4 md:items-center md:gap-[18px]">
        {/* Skjult i det smalle panel (lg), så titlen ikke brydes i mange linjer. */}
        <span className="hidden md:flex lg:hidden xl:flex">
          <OrderThumb order={order} className="h-[75px] w-[120px]" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="sv-muted text-13 font-medium tracking-[0.12em] uppercase">{t(`orders.kind.${order.kind}`)}</span>
          <h2 id="order-title" className="sv-display text-3xl leading-tight md:text-[28px]">
            {gift ? t('gifts.to', { name: gift.recipientName }) : order.kind === 'book' && (order.book.title || t('orders.deletedBook'))}
          </h2>
          <span className="sv-muted flex flex-wrap items-center gap-x-3 text-15">
            {t('orders.number', { number })}
            {/* En ekstra vej ind til gavens side (PDF og kode). */}
            {gift && (
              <>
                <Link
                  to={giftPath(gift.id)}
                  // Så tilbage-linket på gavens side fører hertil igen.
                  state={{ fromOrder: order.id } satisfies OrderOrigin}
                  className="inline-flex items-center gap-0.5 font-bold text-base-content underline underline-offset-[3px]"
                >
                  {t('orders.openGift')}
                  <ChevronRightIcon aria-hidden="true" className="size-4" />
                </Link>
              </>
            )}
          </span>
        </div>
        <OrderBadge order={order} />
      </div>

      {/* Handlingerne står øverst, så de ses uden at scrolle. */}
      <section aria-label={t('orders.actions')} className="flex flex-col gap-3">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(96px,1fr))] gap-2">
          {canMove && (
            <button type="button" aria-expanded={editing === 'delivery'} onClick={() => toggle('delivery')} className={`${actionClass} ${editing === 'delivery' ? 'bg-base-200' : ''}`}>
              <PencilIcon className="size-5" />
              {t('gifts.detail.edit')}
            </button>
          )}
          {canGreet && (
            <button type="button" aria-expanded={editing === 'greeting'} onClick={() => toggle('greeting')} className={`${actionClass} ${editing === 'greeting' ? 'bg-base-200' : ''}`}>
              <UserIcon className="size-5" />
              {t('gifts.detail.editGreeting')}
            </button>
          )}
          {gift && (
            // Printvinduet viser kun gavebeviset (GiftPrint nedenfor); "Gem som PDF" giver PDF'en.
            <button type="button" onClick={() => window.print()} className={actionClass}>
              <DownloadIcon className="size-5" />
              {t('orders.pdf')}
            </button>
          )}
          {/* En slettet bog kan ikke åbnes. */}
          {order.kind === 'book' && order.book.id && (
            <Link to={bookPath(order.book.id)} className={actionClass}>
              <BookOpenIcon className="size-5" />
              {t('orders.openBook')}
            </Link>
          )}
          {order.receiptUrl && (
            <a href={order.receiptUrl} target="_blank" rel="noreferrer" className={actionClass}>
              <ReceiptIcon className="size-5" />
              {t('orders.receipt')}
            </a>
          )}
        </div>
        {editing === 'delivery' && gift && canMove && <DeliveryEditor gift={gift} onClose={() => setEditing(null)} />}
        {editing === 'greeting' && gift && canGreet && <GreetingEditor gift={gift} onClose={() => setEditing(null)} />}
      </section>

      {/* Harmonika: de to <details> deler name, så kun ét er åbent ad gangen.
          Forløbet er åbent fra start, fordi det er det vigtigste. */}
      <details name="order-info" open className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-xl font-medium [&::-webkit-details-marker]:hidden">
          {t('orders.timeline')}
          <ChevronRightIcon aria-hidden="true" className="size-5 transition-transform group-open:rotate-90" />
        </summary>
        <div className="mt-[18px]">
          <Timeline steps={steps} />
        </div>
      </details>

      <details name="order-info" className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 border-t border-base-300 pt-4 text-xl font-medium [&::-webkit-details-marker]:hidden">
          {t('orders.details')}
          <ChevronRightIcon aria-hidden="true" className="size-5 transition-transform group-open:rotate-90" />
        </summary>
        <dl className="mt-2 border-b border-base-300">
          <Row label={t('orders.detail.number')}>{number}</Row>
          {gift && (
            <Row label={t('orders.detail.recipient')}>
              {gift.recipientName}
              {gift.recipientEmail && (
                <>
                  <br />
                  {gift.recipientEmail}
                </>
              )}
            </Row>
          )}
          {gift && <Row label={t('orders.detail.from')}>{gift.fromName}</Row>}
          {order.kind === 'book' && order.book.title && <Row label={t('orders.detail.book')}>{order.book.title}</Row>}
          <Row label={t('orders.detail.payment')}>
            <Spaced>
              {price}
              {method}
            </Spaced>
            {price || method ? <br /> : null}
            <span className="sv-muted">{t('orders.detail.paidOn', { date: formatMoment(order.paidAt, locale) })}</span>
            {order.refunded > 0 && order.currency && (
              <>
                <br />
                {t('orders.detail.refunded', { amount: formatPrice({ amount: order.refunded, currency: order.currency }, locale) })}
              </>
            )}
          </Row>
          {gift && (
            <Row label={t('orders.detail.code')}>
              <span className="font-mono font-semibold tracking-[0.14em]">{formatGiftCode(gift.code)}</span>
            </Row>
          )}
        </dl>
      </details>

      <p className="sv-muted -mt-4 text-15">
        {canMove ? `${t('orders.editNote')} ` : canGreet ? `${t('orders.editNotePrint')} ` : ''}
        {t('orders.help')}{' '}
        <Link to="/contact" className="font-bold text-base-content underline underline-offset-[3px]">
          {t('orders.contact')}
        </Link>
      </p>
      {gift && <GiftPrint gift={gift} />}
    </article>
  );
}
