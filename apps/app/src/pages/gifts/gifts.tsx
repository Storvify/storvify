import { useGifts } from '@storvify/api-client';
import { Link } from 'react-router';
import { GiftCard } from '../../components/gifts/gift-card';
import { GiftRow, GiftTile } from '../../components/gifts/gift-row';
import { ReceivedGiftRow, ReceivedGiftTile } from '../../components/gifts/received-gift';
import { GiftIcon, ReceiptIcon } from '../../components/icons';
import { fieldClass } from '../../components/ui/field';
import { useI18n } from '../../i18n/i18n';
import { useGiftCode } from '../../lib/use-gift-code';

// Gaver: to veje ind, giv en bog eller indløs et gavekort, de gavekort, man
// har fået, og dem, man har givet (docs/DOMAIN.md, "Gavekort"). Selve
// gavekortet bærer siden: et blikfang til at give, kodefeltet direkte på
// siden og gavekortene som små kort, der åbner gavens side. Kvitteringer og
// forløb står under Ordrer og gaver. På mobil ligger det hele i én kolonne,
// og gavekortene er lister.
export function Gifts() {
  const { t } = useI18n();
  const { data } = useGifts();
  const { invalid, submit, inputProps } = useGiftCode('gifts-code');

  return (
    <div className="flex flex-col gap-8 md:gap-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="sv-display text-34 leading-tight md:text-5xl">{t('nav.gifts')}</h1>
        <Link to="/orders" className="btn border-0 bg-base-200 hover:bg-base-300 h-11 rounded-full px-[18px] text-15 font-bold">
          <ReceiptIcon className="size-[18px]" />
          {t('account.orders')}
        </Link>
      </div>

      <div className="flex flex-col gap-4 md:gap-6">
        <section
          aria-labelledby="gifts-give"
          className="grid items-center gap-7 rounded-box bg-base-200 p-6 md:grid-cols-[minmax(0,1fr)_320px] md:gap-10 md:p-10 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-16 lg:p-14"
        >
          <div className="flex flex-col gap-3.5 md:items-start md:gap-5">
            <span className="sv-muted text-13 font-medium tracking-[0.12em] uppercase">
              {t('gifts.buy.product')}
            </span>
            <h2 id="gifts-give" className="sv-display text-28 leading-tight md:text-4xl lg:text-5xl">
              {t('gifts.giveTitle')}
            </h2>
            <p className="sv-muted max-w-[36ch] text-17 md:text-19">{t('gifts.giveText')}</p>
            <Link
              to="/gifts/new"
              className="btn btn-secondary mt-2 h-13 rounded-full px-8 text-17 font-bold md:h-14"
            >
              {t('gifts.giveButton')}
            </Link>
            <span className="sv-muted text-center text-15 md:text-left">
              {t('gifts.buy.validity')}
            </span>
          </div>
          {/* Kortet står øverst på mobil og til højre på store skærme. */}
          <div
            aria-hidden="true"
            className="-order-1 w-1/2 pt-1 md:order-none md:w-auto md:p-0"
          >
            <div className="rotate-2 md:rotate-3">
              <GiftCard
                recipientName={t('gifts.sampleTo')}
                fromName={t('gifts.sampleFrom')}
                state="active"
                size="lg"
              />
            </div>
          </div>
        </section>

        <section
          aria-labelledby="gifts-redeem"
          className="flex flex-col gap-4 rounded-box border border-base-300 p-6 md:flex-row md:items-center md:gap-5 md:px-8"
        >
          <div className="flex min-w-0 flex-1 items-center gap-4 md:gap-5">
            <span
              aria-hidden="true"
              className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content"
            >
              <GiftIcon className="size-5" />
            </span>
            <div className="flex min-w-0 flex-col">
              <h2 id="gifts-redeem" className="text-xl leading-snug font-medium">
                {t('gifts.redeemTitle')}
              </h2>
              <p className="sv-muted text-base">{t('gifts.redeemText')}</p>
            </div>
          </div>
          <form onSubmit={submit} noValidate className="flex flex-col gap-1.5 md:items-end">
            <div className="flex flex-col gap-3 md:flex-row">
              <label htmlFor="gifts-code" className="sr-only">
                {t('giftCode.label')}
              </label>
              <div className="md:w-60">
                <input
                  {...inputProps}
                  placeholder="ABCD-EFGH-2345"
                  aria-describedby={invalid ? 'gifts-code-error' : undefined}
                  className={`${fieldClass} h-12 font-mono tracking-[0.14em] uppercase placeholder:opacity-40`}
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary h-12 rounded-full px-7 text-17 font-bold"
              >
                {t('gifts.redeemShort')}
              </button>
            </div>
            {invalid && (
              <span id="gifts-code-error" className="text-15 font-medium text-error">
                {t('giftCode.invalid')}
              </span>
            )}
          </form>
        </section>
      </div>

      {/* Kun når man har fået et gavekort; ellers fylder sektionen ikke. */}
      {data && data.received.length > 0 && (
        <section aria-labelledby="gifts-received" className="flex flex-col md:mt-2">
          <h2 id="gifts-received" className="mb-1.5 text-xl font-medium md:mb-5">
            {t('gifts.received')}
          </h2>
          <div className="flex flex-col md:hidden">
            {data.received.map((gift) => <ReceivedGiftRow key={gift.code} gift={gift} />)}
          </div>
          <div className="hidden grid-cols-2 gap-x-6 gap-y-8 md:grid lg:grid-cols-3">
            {data.received.map((gift) => <ReceivedGiftTile key={gift.code} gift={gift} />)}
          </div>
        </section>
      )}

      <section aria-labelledby="gifts-mine" className="flex flex-col md:mt-2">
        <h2 id="gifts-mine" className="mb-1.5 text-xl font-medium md:mb-5">
          {t('gifts.mine')}
        </h2>
        {data && data.gifts.length === 0 && (
          <p className="sv-muted border-t border-base-300 py-3.5 text-17">{t('gifts.none')}</p>
        )}
        {/* En liste på mobil, små gavekort på store skærme. */}
        <div className="flex flex-col md:hidden">
          {data?.gifts.map((gift) => <GiftRow key={gift.id} gift={gift} />)}
        </div>
        <div className="hidden grid-cols-2 gap-x-6 gap-y-8 md:grid lg:grid-cols-3">
          {data?.gifts.map((gift) => <GiftTile key={gift.id} gift={gift} />)}
        </div>
      </section>
    </div>
  );
}
