import { GIFT_PAID_POLLS, queryKeys, useGifts } from '@storvify/api-client';
import { formatGiftCode, type Gift } from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, Navigate, useOutletContext, useParams, useSearchParams } from 'react-router';
import { GiftCard } from '../../components/gifts/gift-card';
import { giftStatusLine } from '../../components/gifts/gift-row';
import { CheckIcon, DownloadIcon, InfoIcon } from '../../components/icons';
import { useI18n } from '../../i18n/i18n';
import { formatDay } from '../../lib/format-day';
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
    <div role="status" className="mx-auto flex max-w-[560px] flex-col items-center gap-4 py-16 text-center">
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

function GiftReceipt({ gift, paid }: { gift: Gift; paid: boolean }) {
  const { locale, t } = useI18n();
  const session = useOutletContext<Session>();
  const code = formatGiftCode(gift.code);
  const lead =
    gift.status === 'scheduled'
      ? t('gifts.detail.scheduled', { name: gift.recipientName, date: formatDay(gift.deliverOn, locale) })
      : gift.status === 'sent' && gift.delivery === 'print'
        ? t('gifts.detail.print')
        : giftStatusLine(gift, locale, t);
  // Koden står fremhævet midt i sætningen.
  const [before, after] = t('gifts.detail.howTo', { name: gift.recipientName, code: '\u0000' }).split('\u0000');

  return (
    <div className="mx-auto flex max-w-[680px] flex-col items-center gap-8 text-center md:gap-9">
      <span aria-hidden="true" className="flex size-[72px] items-center justify-center rounded-full bg-base-200">
        <CheckIcon className="size-8 text-primary" />
      </span>
      <div className="flex flex-col gap-2.5">
        <h1 className="sv-display text-34 leading-tight md:text-5xl">
          {paid ? t('gifts.detail.ready') : t('gifts.to', { name: gift.recipientName })}
        </h1>
        <p className="sv-muted text-19">
          {lead}
          {paid && session.user.email && <> {t('gifts.detail.receipt', { email: session.user.email })}</>}
        </p>
      </div>
      <GiftCard
        recipientName={gift.recipientName}
        message={gift.message}
        fromName={gift.fromName}
        code={gift.code}
        state={gift.status === 'redeemed' ? 'redeemed' : 'active'}
        qr={`${window.location.origin}/gift/${gift.code}`}
        size="lg"
      />
      <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
        <Link to={`/gifts/${gift.id}/print`} className="btn btn-primary h-14 rounded-full px-7 text-17 font-bold">
          <DownloadIcon className="size-5" />
          {t('gifts.detail.pdf')}
        </Link>
        <Link to="/gifts" className="btn btn-outline h-14 rounded-full border-base-300 px-7 text-17 font-bold">
          {t('gifts.detail.all')}
        </Link>
      </div>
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
    </div>
  );
}
