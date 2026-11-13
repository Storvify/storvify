import {
  ApiError,
  GIFT_PAID_POLLS,
  queryKeys,
  useGifts,
  useUpdateGiftDelivery,
} from '@storvify/api-client';
import {
  formatGiftCode,
  giftSendsNow,
  giftToday,
  UpdateGiftDeliverySchema,
  type Gift,
} from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useOutletContext, useParams, useSearchParams } from 'react-router';
import { GiftCard } from '../../components/gifts/gift-card';
import { GiftPrint } from '../../components/gifts/gift-print';
import { giftStatusLine } from '../../components/gifts/gift-row';
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  InfoIcon,
  PencilIcon,
} from '../../components/icons';
import { fieldClass, labelClass } from '../../components/support/support-page';
import { FormError } from '../../components/ui/form-error';
import { useI18n } from '../../i18n/i18n';
import { formatDay, formatTime } from '../../lib/format-day';
import { saveGiftDraft } from '../../lib/gift-draft';

// Et gavekort (designet "Gavekort - købsflow", kvitteringen): kortet med
// QR-koden, PDF'en og hvordan modtageren indløser det. Stripe sender køberen
// hertil med ?paid=1; webhooken kan komme lidt efter, så vi venter på den.
export function GiftDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const paid = params.get('paid') === '1';
  const { t } = useI18n();
  // dataUpdatedAt skifter ved hver hentning, så siden tegnes igen, selv når
  // listen er uændret, og tælleren nedenfor følger med.
  const { data, dataUpdatedAt } = useGifts({ pollUntilPaid: paid ? id : undefined });
  void dataUpdatedAt;
  // Hvor mange gange listen er hentet.
  const fetches = useQueryClient().getQueryState(queryKeys.gifts.all)?.dataUpdateCount ?? 0;
  const gift = data?.gifts.find((g) => g.id === id);

  // Købet er gennemført, så udkastet fra købsflowet skal ikke dukke op igen.
  useEffect(() => {
    if (paid && gift) saveGiftDraft(null);
  }, [paid, gift]);

  if (!data) return null;
  if (gift) return <GiftReceipt gift={gift} paid={paid} />;
  if (!paid) return <Navigate to="/gifts" replace />;

  const gaveUp = fetches >= GIFT_PAID_POLLS;
  return (
    <div
      role="status"
      className="mx-auto flex max-w-[560px] flex-col items-center gap-4 py-16 text-center"
    >
      {gaveUp ? (
        <>
          <p className="text-19">{t('gifts.detail.notYet')}</p>
          <Link to="/gifts" className="btn btn-outline h-14 rounded-full px-7 text-17 font-bold">
            {t('gifts.detail.all')}
          </Link>
        </>
      ) : (
        <>
          <span className="loading loading-spinner loading-lg text-primary" />
          <p className="text-19">{t('gifts.detail.waiting')}</p>
        </>
      )}
    </div>
  );
}

/** "Ret levering": køberen flytter en planlagt gave til en anden dag eller et andet klokkeslæt. */
function DeliveryEditor({ gift, onClose }: { gift: Gift; onClose: () => void }) {
  const { t } = useI18n();
  const update = useUpdateGiftDelivery(gift.id);
  const [deliverOn, setDeliverOn] = useState(gift.deliverOn);
  const [deliverTime, setDeliverTime] = useState(gift.deliverTime);
  const today = giftToday();
  const valid = UpdateGiftDeliverySchema.safeParse({ deliverOn, deliverTime }).success && deliverOn >= today;
  // 409: gaven er sendt i mellemtiden.
  const sent = update.error instanceof ApiError && update.error.status === 409;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    update.mutate({ deliverOn, deliverTime }, { onSuccess: onClose });
  };

  return (
    <form
      onSubmit={submit}
      className="flex w-full max-w-[640px] flex-col gap-4 rounded-[18px] bg-base-200 p-5 text-left"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_10.5rem] gap-3">
        <label className="flex min-w-0 flex-col gap-2">
          <span className={labelClass}>{t('gifts.buy.deliverOn')}</span>
          <input
            type="date"
            value={deliverOn}
            min={today}
            onChange={(e) => setDeliverOn(e.target.value)}
            className={`${fieldClass} h-[52px]`}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-2">
          <span className={labelClass}>{t('gifts.buy.deliverTime')}</span>
          <input
            type="time"
            value={deliverTime}
            onChange={(e) => setDeliverTime(e.target.value)}
            className={`${fieldClass} h-[52px]`}
          />
        </label>
      </div>
      <span className="sv-muted text-15">{t('gifts.buy.deliverOnHint')}</span>
      {update.isError && (
        <FormError>{sent ? t('gifts.detail.editSent') : t('gifts.detail.editError')}</FormError>
      )}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={!valid || update.isPending}
          className="btn btn-primary h-12 rounded-full px-6 text-17 font-bold"
        >
          {update.isPending && <span className="loading loading-spinner loading-sm" />}
          {t('gifts.detail.editSave')}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="btn btn-ghost h-12 rounded-full px-6 text-17 font-bold"
        >
          {t('gifts.detail.editCancel')}
        </button>
      </div>
    </form>
  );
}

function GiftReceipt({ gift, paid }: { gift: Gift; paid: boolean }) {
  const { locale, t } = useI18n();
  const session = useOutletContext<Session>();
  const code = formatGiftCode(gift.code);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const sendsNow = giftSendsNow(gift.deliverOn, gift.deliverTime);
  const lead =
    gift.status === 'scheduled' && sendsNow
      ? t('gifts.detail.sendingNow', { name: gift.recipientName })
      : gift.status === 'scheduled'
        ? t('gifts.detail.scheduled', {
            name: gift.recipientName,
            date: formatDay(gift.deliverOn, locale),
            time: formatTime(gift.deliverTime, locale),
          })
        : gift.status === 'sent' && gift.delivery === 'print'
          ? t('gifts.detail.print')
          : giftStatusLine(gift, locale, t);
  // Koden står fremhævet midt i sætningen.
  const [before, after] = t('gifts.detail.howTo', {
    name: gift.recipientName,
    code: '\u0000',
  }).split('\u0000');

  return (
    // w-full: kolonnen skal have en fast bredde, ellers bliver kortet med
    // hover-3d 0 bredt i Chrome.
    <div className="mx-auto flex w-full max-w-[680px] flex-col items-center gap-8 text-center md:gap-9">
      <Link
        to="/gifts"
        className="btn btn-ghost -mb-4 h-11 gap-2 self-start px-3 text-base font-bold md:-mb-5"
      >
        <ArrowLeftIcon className="size-5" />
        {t('nav.gifts')}
      </Link>
      <div className="flex flex-col gap-2.5">
        <h1 className="sv-display text-34 leading-tight md:text-5xl">
          {paid ? t('gifts.detail.ready') : t('gifts.to', { name: gift.recipientName })}
        </h1>
        <p className="sv-muted text-19">
          {lead}
          {paid && session.user.email && (
            <> {t('gifts.detail.receipt', { email: session.user.email })}</>
          )}
          {/* På sin egen linje, så den ikke flyder sammen med tidspunktet. */}
          {gift.status === 'scheduled' && !sendsNow && (
            <span className="block">{t('gifts.detail.editHint')}</span>
          )}
        </p>
      </div>
      <GiftCard
        recipientName={gift.recipientName}
        fromName={gift.fromName}
        state={gift.status === 'redeemed' ? 'redeemed' : 'active'}
        code={gift.code}
        size="lg"
      />
      <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
        <button
          type="button"
          onClick={() => window.print()}
          className="btn btn-primary h-14 rounded-full px-7 text-17 font-bold"
        >
          <DownloadIcon className="size-5" />
          {t('gifts.detail.pdf')}
        </button>
        <button
          type="button"
          onClick={() =>
            navigator.clipboard.writeText(code).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            })
          }
          className="btn btn-outline h-14 rounded-full border-base-300 px-7 text-17 font-bold"
        >
          {copied ? <CheckIcon className="size-5" /> : <CopyIcon className="size-5" />}
          {copied ? t('gifts.detail.copied') : t('gifts.detail.copy')}
        </button>
        {gift.status === 'scheduled' && (
          // Knappen åbner og lukker formularen.
          <button
            type="button"
            aria-expanded={editing}
            onClick={() => setEditing((open) => !open)}
            className={`btn btn-outline h-14 rounded-full border-base-300 px-7 text-17 font-bold ${editing ? 'bg-base-200' : ''}`}
          >
            <PencilIcon className="size-5" />
            {t('gifts.detail.edit')}
          </button>
        )}
      </div>
      <p className="sv-muted -mt-5 text-15 md:-mt-6">{t('gifts.print.hint')}</p>
      {gift.status === 'scheduled' && editing && (
        <DeliveryEditor gift={gift} onClose={() => setEditing(false)} />
      )}
      {gift.status !== 'redeemed' && gift.status !== 'expired' && (
        <p className="flex max-w-[640px] gap-3 rounded-[18px] bg-base-200 px-5 py-4 text-left text-base">
          <InfoIcon className="mt-0.5 size-5 shrink-0" />
          <span>
            {before}
            <strong className="font-mono tracking-[0.14em]">{code}</strong>
            {after}
          </span>
        </p>
      )}
      <GiftPrint gift={gift} />
    </div>
  );
}
