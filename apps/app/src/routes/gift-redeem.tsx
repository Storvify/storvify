import { GiftCodeSchema } from '@storvify/shared';
import { useParams } from 'react-router';
import { useI18n } from '../i18n/i18n';

export function GiftRedeem() {
  const { t } = useI18n();
  const { code } = useParams();
  const parsed = GiftCodeSchema.safeParse(code);

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      {parsed.success ? (
        <>
          <h1 className="sv-display text-[34px] leading-tight">{t('giftRedeem.title')}</h1>
          <p className="mt-2 sv-muted">{t('giftRedeem.code', { code: parsed.data })}</p>
        </>
      ) : (
        <h1 className="sv-display text-[34px] leading-tight">{t('giftRedeem.invalid')}</h1>
      )}
    </main>
  );
}
