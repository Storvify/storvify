import { GIFT_PAID_POLLS, queryKeys, useGifts } from '@storvify/api-client';
import { formatGiftCode, giftSendsNow, isGiftOpen, type Gift } from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useOutletContext, useParams, useSearchParams } from 'react-router';
import { GiftCard } from '../../components/gifts/gift-card';
import { GiftPrint } from '../../components/gifts/gift-print';
import { giftStatusLine } from '../../components/gifts/gift-row';
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  InfoIcon,
} from '../../components/icons';
import { useI18n } from '../../i18n/i18n';
import { formatDay, formatTime } from '../../lib/format-day';
import { saveGiftDraft } from '../../lib/gift-draft';
import { orderOrigin } from '../../lib/order-origin';
import { orderPath } from '../../lib/paths';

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
          <Link to="/orders" className="btn border-0 bg-base-200 hover:bg-base-300 h-14 rounded-full px-7 text-17 font-bold">
            {t('account.orders')}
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

function GiftReceipt({ gift, paid }: { gift: Gift; paid: boolean }) {
  const { locale, t } = useI18n();
  const session = useOutletContext<Session>();
  // Tilbage går derhen, man kom fra: ordren under Ordrer og gaver (linket
  // sender ordrens id med), ellers Gaver.
  const fromOrder = orderOrigin(useLocation().state);
  const code = formatGiftCode(gift.code);
  // Højst én af formularerne er åben ad gangen.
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
        to={fromOrder ? orderPath(fromOrder) : '/gifts'}
        className="btn btn-ghost -mb-4 h-11 gap-2 self-start px-3 text-base font-bold md:-mb-5"
      >
        <ArrowLeftIcon className="size-5" />
        {fromOrder ? t('account.orders') : t('nav.gifts')}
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
        </p>
      </div>
      <GiftCard
        recipientName={gift.recipientName}
        fromName={gift.fromName}
        state={gift.status === 'redeemed' ? 'redeemed' : 'active'}
        code={gift.code}
        size="lg"
      />
      <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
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
          className="btn border-0 bg-base-200 hover:bg-base-300 h-14 rounded-full px-7 text-17 font-bold"
        >
          {copied ? <CheckIcon className="size-5" /> : <CopyIcon className="size-5" />}
          {copied ? t('gifts.detail.copied') : t('gifts.detail.copy')}
        </button>
      </div>
      <p className="sv-muted -mt-5 text-15 md:-mt-6">{t('gifts.print.hint')}</p>
      {isGiftOpen(gift.status) && (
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
