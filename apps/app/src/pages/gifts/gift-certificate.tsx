import { useGifts } from '@storvify/api-client';
import { QRCodeSVG } from 'qrcode.react';
import { Navigate, useParams } from 'react-router';
import logo from '../../assets/logo.png';
import { FlowBackBar } from '../../components/book/flow';
import { useI18n } from '../../i18n/i18n';
import { formatDay } from '../../lib/format-day';

// Gavebeviset til print: til og fra, hilsenen, koden og en QR-kode til
// indløsningen. Uden menu, så det kan printes direkte fra browseren.
export function GiftCertificate() {
  const { locale, t } = useI18n();
  const { id } = useParams();
  const { data } = useGifts();

  if (!data) return null;
  const gift = data.gifts.find((g) => g.id === id);
  if (!gift) return <Navigate to="/gifts" replace />;
  const url = `${window.location.origin}/gift/${gift.code}`;

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="print:hidden">
        <FlowBackBar to="/gifts" label={t('nav.gifts')} width="max-w-2xl" />
      </div>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-6 sm:px-8 print:p-0">
        <article className="flex flex-col items-center gap-6 rounded-box border border-base-300 px-6 py-10 text-center sm:px-12 print:border-0">
          <img src={logo} alt="Storvify" className="h-8" />
          <h1 className="sv-display text-[40px] leading-tight sm:text-5xl">{t('gifts.certificate')}</h1>
          <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-left text-xl">
            <dt className="sv-muted">{t('gifts.toLabel')}</dt>
            <dd className="font-bold">{gift.recipientName}</dd>
            <dt className="sv-muted">{t('gifts.fromLabel')}</dt>
            <dd className="font-bold">{gift.fromName}</dd>
          </dl>
          <p className="text-lg">{t('gifts.line')}</p>
          {gift.message && <blockquote className="whitespace-pre-line text-17 italic">{gift.message}</blockquote>}
          <QRCodeSVG value={url} size={160} marginSize={2} title={url} />
          <div className="flex flex-col gap-1">
            <span className="sv-muted text-15">{t('gifts.codeLabel')}</span>
            <span className="font-mono text-2xl font-bold tracking-[0.2em]">{gift.code}</span>
            <span className="sv-muted text-15 break-all">{url}</span>
          </div>
        </article>
        <p className="sv-muted text-center text-15 print:hidden">
          {gift.status === 'scheduled'
            ? t('gifts.status.scheduled', { email: gift.recipientEmail ?? '', date: formatDay(gift.deliverOn, locale) })
            : gift.status === 'expired'
              ? t('gifts.status.expired', { date: formatDay(gift.expiresOn, locale) })
              : t(`gifts.status.${gift.status}`, { email: gift.recipientEmail ?? '' })}
        </p>
        <button type="button" onClick={() => window.print()} className="btn btn-primary btn-lg self-center px-8 font-bold print:hidden">
          {t('gifts.print')}
        </button>
      </main>
    </div>
  );
}
