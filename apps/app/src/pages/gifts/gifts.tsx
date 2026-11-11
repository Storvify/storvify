import { useGifts } from '@storvify/api-client';
import { Link } from 'react-router';
import { GiftRow } from '../../components/gifts/gift-row';
import { GiftIcon } from '../../components/icons';
import { useI18n } from '../../i18n/i18n';

// Gaver (designet "Gavekort - indløsning", Indløs 1): to veje ind, indløs et
// gavekort eller giv en bog, og listen over de gavekort, man har givet
// (docs/DOMAIN.md, "Gavekort").
export function Gifts() {
  const { t } = useI18n();
  const { data } = useGifts();

  return (
    <div className="flex flex-col gap-8 md:gap-12">
      <h1 className="sv-display text-34 leading-tight md:text-5xl">{t('nav.gifts')}</h1>

      <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-6">
        <section aria-labelledby="gifts-redeem" className="flex flex-col gap-3.5 rounded-box bg-primary p-6 text-primary-content md:p-8">
          <h2 id="gifts-redeem" className="text-22 leading-snug font-medium">
            {t('gifts.redeemTitle')}
          </h2>
          <p className="text-base opacity-80">{t('gifts.redeemText')}</p>
          <Link to="/gifts/redeem" className="btn mt-auto h-13 rounded-full border-0 bg-primary-content text-17 font-bold text-primary">
            <GiftIcon className="size-5" />
            {t('gifts.redeemButton')}
          </Link>
        </section>
        <section aria-labelledby="gifts-give" className="flex flex-col gap-3.5 rounded-box bg-base-200 p-6 md:p-8">
          <h2 id="gifts-give" className="text-22 leading-snug font-medium">
            {t('gifts.giveTitle')}
          </h2>
          <p className="sv-muted text-base">{t('gifts.giveText')}</p>
          <Link to="/gifts/new" className="btn btn-secondary mt-auto h-13 rounded-full text-17 font-bold">
            {t('gifts.giveButton')}
          </Link>
        </section>
      </div>

      <section aria-labelledby="gifts-mine" className="flex flex-col">
        <h2 id="gifts-mine" className="mb-1.5 text-xl font-medium">
          {t('gifts.mine')}
        </h2>
        {data && data.gifts.length === 0 && <p className="sv-muted border-t border-base-300 py-3.5 text-17">{t('gifts.none')}</p>}
        {data?.gifts.map((gift) => <GiftRow key={gift.id} gift={gift} />)}
      </section>
    </div>
  );
}
