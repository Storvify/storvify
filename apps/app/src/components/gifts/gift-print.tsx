import { formatGiftCode, giftCoversLife, type Gift } from '@storvify/shared';
import { QRCodeSVG } from 'qrcode.react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../i18n/i18n';
import { formatDay } from '../../lib/format-day';
import { ChevronRightIcon } from '../icons';
import { GIFT_CREME, GIFT_FRONT, GIFT_PINK, GiftFace, GiftLogo, GiftSMark } from './gift-card';

// Ved print skjules appen (#root), så kun gavebeviset kommer med.
const PRINT_CSS = `
@page { size: A5 landscape; margin: 0; }
@media print { html, body { background: #fff; } #root { display: none; } }
`;

/** Én A5-side på tværs. Alt inde i skaleres med bredden (cqw). */
function Sheet({ background, children }: { background: string; children: ReactNode }) {
  return (
    <section
      className="@container relative h-[148mm] w-[210mm] overflow-hidden break-after-page [print-color-adjust:exact]"
      style={{ background, color: GIFT_CREME }}
    >
      {children}
    </section>
  );
}

// Gavebeviset til print (designet "Gavebevis - final"): forside med sloganet
// og bagside med QR-koden og koden, hver på sin A5-side. Det ligger uden for
// appen og vises kun ved print; "Gem som PDF" i printvinduet giver PDF'en.
export function GiftPrint({ gift }: { gift: Gift }) {
  const { locale, t } = useI18n();
  const url = `${window.location.origin}/gift/${gift.code}`;

  return createPortal(
    <div className="hidden print:block">
      <style>{PRINT_CSS}</style>
      <Sheet background={GIFT_FRONT}>
        <GiftFace
          recipientName={gift.recipientName}
          fromName={gift.fromName}
          aside={
            <span className="flex shrink-0 items-center gap-[1cqw] text-[2.2cqw]">
              {t('gifts.print.turn')}
              <ChevronRightIcon className="size-[2.5cqw]" />
            </span>
          }
        />
      </Sheet>

      <Sheet background="linear-gradient(340deg, #5A0A36 0%, #45062A 45%, #24020F 100%)">
        <GiftSMark className="top-[19cqw] -right-[26cqw] size-[72cqw] opacity-[0.07]" />
        <div className="relative grid h-full grid-cols-[minmax(0,1fr)_27.5cqw] gap-[5cqw] px-[6.25cqw] py-[5.6cqw]">
          <div className="flex flex-col justify-between">
            <div className="flex flex-col gap-[2.5cqw]">
              <span
                className="text-[2cqw] font-medium tracking-[0.12em] uppercase"
                style={{ color: GIFT_PINK }}
              >
                {t('gifts.print.howTitle')}
              </span>
              <ol className="flex flex-col gap-[1.6cqw]">
                {(['gifts.print.step1', 'gifts.print.step2', 'gifts.print.step3'] as const).map(
                  (key, index) => (
                    <li
                      key={key}
                      className="flex items-center gap-[1.9cqw] text-[2.65cqw] leading-[1.35]"
                    >
                      <span className="flex size-[4.4cqw] shrink-0 items-center justify-center rounded-full border border-[rgba(252,246,234,0.35)] text-[2.2cqw] font-bold">
                        {index + 1}
                      </span>
                      {t(key)}
                    </li>
                  ),
                )}
              </ol>
              <p className="text-[2.2cqw] opacity-80">
                {t(giftCoversLife(gift.extraPages) ? 'gifts.print.coversLife' : 'gifts.print.coversShort')}
              </p>
            </div>
            <div className="flex flex-col gap-[1cqw]">
              <span className="text-[2.2cqw] opacity-80">{t('gifts.print.orCode')}</span>
              <span className="self-start rounded-[1.9cqw] bg-[rgba(252,246,234,0.12)] px-[2.5cqw] py-[1.6cqw] font-mono text-[3.4cqw] font-semibold tracking-[0.16em] shadow-[inset_0_0_0_1px_rgba(252,246,234,0.35)]">
                {formatGiftCode(gift.code)}
              </span>
            </div>
          </div>
          <div className="flex flex-col items-center justify-between">
            {/* Lys QR-kode direkte på den mørke flade, uden baggrund. */}
            <QRCodeSVG
              value={url}
              bgColor="transparent"
              fgColor={GIFT_CREME}
              className="size-[25.8cqw]"
              role="img"
              aria-label={t('gifts.card.qr')}
            />
            <div className="flex flex-col items-center gap-[1cqw]">
              <GiftLogo className="text-[3.1cqw]" />
              <span className="text-[2cqw] opacity-80">
                {t('gifts.print.validUntil', { date: formatDay(gift.expiresOn, locale) })}
              </span>
            </div>
          </div>
        </div>
      </Sheet>
    </div>,
    document.body,
  );
}
