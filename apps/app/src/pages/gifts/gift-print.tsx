import { useGifts } from '@storvify/api-client';
import { formatGiftCode } from '@storvify/shared';
import { QRCodeSVG } from 'qrcode.react';
import type { ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { GIFT_CREME, GIFT_PLUM, GiftLogo } from '../../components/gifts/gift-card';
import { ArrowLeftIcon, ChevronRightIcon, DownloadIcon } from '../../components/icons';
import { useI18n } from '../../i18n/i18n';
import { formatDay } from '../../lib/format-day';

const PINK = '#FFD0CB';
const PRINT_CSS = `
@page { size: A5 landscape; margin: 0; }
@media print { html, body { background: #fff; } }
`;

/** Det store S fra logoet som vandmærke. */
function SMark({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className={`absolute ${className}`}>
      <path
        d="M 72 25 C 66 17, 55 14, 45 15.5 C 32 17.5, 26 28, 31.5 37 C 37 46, 63 47.5, 69 58.5 C 75 69.5, 67 83.5, 51.5 84.5 C 42 85, 35 82, 30 77.5"
        fill="none"
        stroke={PINK}
        strokeWidth="12.5"
        strokeLinecap="round"
      />
      <circle cx="21.6" cy="69.6" r="5.4" fill={PINK} />
      <circle cx="14.8" cy="60.6" r="3.5" fill={PINK} opacity="0.65" />
    </svg>
  );
}

/** Én A5-side på tværs. På skærmen skaleres den til bredden; alt inde i følger med (cqw). */
function Sheet({ background, children }: { background: string; children: ReactNode }) {
  return (
    <section
      className="@container relative mx-auto aspect-[210/148] w-full max-w-[210mm] overflow-hidden rounded-box shadow-lg [print-color-adjust:exact] print:h-[148mm] print:w-[210mm] print:max-w-none print:break-after-page print:rounded-none print:shadow-none"
      style={{ background, color: GIFT_CREME }}
    >
      {children}
    </section>
  );
}

// Gavebeviset til print (designet "Gavebevis - final"): forside med hilsenen
// og bagside med QR-koden og koden, hver på sin A5-side. "Gem som PDF" i
// browserens printvindue giver PDF'en.
export function GiftPrint() {
  const { locale, t } = useI18n();
  const { id } = useParams();
  const { data } = useGifts();

  if (!data) return null;
  const gift = data.gifts.find((g) => g.id === id);
  if (!gift) return <Navigate to="/gifts" replace />;
  const url = `${window.location.origin}/gift/${gift.code}`;

  return (
    <div className="flex min-h-dvh flex-col gap-6 bg-base-200 px-4 py-6 sm:px-8 print:block print:bg-white print:p-0">
      <style>{PRINT_CSS}</style>
      <div className="mx-auto flex w-full max-w-[210mm] flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to={`/gifts/${gift.id}`} className="btn btn-ghost h-11 gap-2 px-3 text-base font-bold">
          <ArrowLeftIcon className="size-5" />
          {t('gifts.print.back')}
        </Link>
        <button type="button" onClick={() => window.print()} className="btn btn-primary h-12 rounded-full px-6 text-17 font-bold">
          <DownloadIcon className="size-5" />
          {t('gifts.print.save')}
        </button>
        <p className="sv-muted w-full text-right text-15">{t('gifts.print.hint')}</p>
      </div>

      <Sheet background={`linear-gradient(160deg, ${GIFT_PLUM} 0%, ${GIFT_PLUM} 40%, #A01C47 85%, #C4234F 110%)`}>
        <SMark className="-top-[6cqw] -right-[23cqw] size-[72cqw] opacity-[0.08]" />
        <div className="relative flex h-full flex-col justify-between px-[6.9cqw] py-[6.25cqw]">
          <div className="flex items-center justify-between">
            <GiftLogo className="text-[4.4cqw]" />
            <span className="text-[2cqw] font-medium tracking-[0.12em] uppercase" style={{ color: PINK }}>
              {t('gifts.card.badge')}
            </span>
          </div>
          <div className="flex max-w-[74%] flex-col gap-[1.6cqw]">
            <span className="text-[2.8cqw]" style={{ color: PINK }}>
              {t('gifts.to', { name: gift.recipientName })}
            </span>
            <p className="text-[6.9cqw] leading-[1.06] tracking-[-0.03em] break-words">{gift.message || t('gifts.card.defaultMessage')}</p>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-[2.65cqw] opacity-80">{t('gifts.card.from', { name: gift.fromName })}</span>
            <span className="flex items-center gap-[1cqw] text-[2.2cqw]">
              {t('gifts.print.turn')}
              <ChevronRightIcon className="size-[2.5cqw]" />
            </span>
          </div>
        </div>
      </Sheet>

      <Sheet background="linear-gradient(340deg, #5A0A36 0%, #45062A 45%, #24020F 100%)">
        <SMark className="top-[19cqw] -right-[26cqw] size-[72cqw] opacity-[0.07]" />
        <div className="relative grid h-full grid-cols-[minmax(0,1fr)_27.5cqw] gap-[5cqw] px-[6.25cqw] py-[5.6cqw]">
          <div className="flex flex-col justify-between">
            <div className="flex flex-col gap-[2.5cqw]">
              <span className="text-[2cqw] font-medium tracking-[0.12em] uppercase" style={{ color: PINK }}>
                {t('gifts.print.howTitle')}
              </span>
              <ol className="flex flex-col gap-[1.6cqw]">
                {(['gifts.print.step1', 'gifts.print.step2', 'gifts.print.step3'] as const).map((key, index) => (
                  <li key={key} className="flex items-center gap-[1.9cqw] text-[2.65cqw] leading-[1.35]">
                    <span className="flex size-[4.4cqw] shrink-0 items-center justify-center rounded-full border border-[rgba(252,246,234,0.35)] text-[2.2cqw] font-bold">
                      {index + 1}
                    </span>
                    {t(key)}
                  </li>
                ))}
              </ol>
            </div>
            <div className="flex flex-col gap-[1cqw]">
              <span className="text-[2.2cqw] opacity-80">{t('gifts.print.orCode')}</span>
              <span className="self-start rounded-[1.9cqw] bg-[rgba(252,246,234,0.12)] px-[2.5cqw] py-[1.6cqw] font-mono text-[3.4cqw] font-semibold tracking-[0.16em] shadow-[inset_0_0_0_1px_rgba(252,246,234,0.35)]">
                {formatGiftCode(gift.code)}
              </span>
            </div>
          </div>
          <div className="flex flex-col items-center justify-between">
            {/* Lys baggrund under QR-koden, så alle telefoner kan læse den. */}
            <div className="rounded-[1.9cqw] p-[1.9cqw]" style={{ background: GIFT_CREME }}>
              <QRCodeSVG value={url} bgColor={GIFT_CREME} fgColor={GIFT_PLUM} className="size-[22cqw]" role="img" aria-label={t('gifts.card.qr')} />
            </div>
            <div className="flex flex-col items-center gap-[1cqw]">
              <GiftLogo className="text-[3.1cqw]" />
              <span className="text-[2cqw] opacity-80">{t('gifts.print.validUntil', { date: formatDay(gift.expiresOn, locale) })}</span>
            </div>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
