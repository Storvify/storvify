import { formatGiftCode } from '@storvify/shared';
import { QRCodeSVG } from 'qrcode.react';
import { useId } from 'react';
import { useI18n } from '../../i18n/i18n';

// Gavekortet er et fast motiv fra designet ("Gavekort - kort, email og
// print"), så farverne står her og følger ikke temaet. Alt skaleres med
// kortets bredde (cqw), så det ser ens ud i alle størrelser.
export const GIFT_PLUM = '#45062A';
export const GIFT_CREME = '#FFF3F0';
const ROSA = '#FCE7E2';
const KORAL = '#FF665E';

const WIDTH = { sm: 'max-w-[240px]', md: 'max-w-[400px]', lg: 'max-w-[640px]' } as const;

export interface GiftCardProps {
  recipientName: string;
  message: string | null;
  fromName: string;
  // Uden kode (forhåndsvisning før købet) vises en pladsholder.
  code: string | null;
  state: 'active' | 'redeemed';
  // Adressen, QR-koden peger på.
  qr?: string;
  size?: keyof typeof WIDTH;
  className?: string;
}

/** Storvify-logoet i lys udgave til den mørke flade. */
export function GiftLogo({ className }: { className?: string }) {
  const id = useId();
  return (
    <span role="img" aria-label="Storvify" className={`inline-flex items-end font-display leading-none font-bold ${className ?? ''}`}>
      <svg viewBox="12.5 10.5 65 79.5" aria-hidden="true" className="mr-[0.01em] mb-[0.02em] h-[0.9em] w-auto">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffd0cb" />
            <stop offset="1" stopColor="#ffb3ac" />
          </linearGradient>
        </defs>
        <path
          d="M 72 25 C 66 17, 55 14, 45 15.5 C 32 17.5, 26 28, 31.5 37 C 37 46, 63 47.5, 69 58.5 C 75 69.5, 67 83.5, 51.5 84.5 C 42 85, 35 82, 30 77.5"
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth="12.5"
          strokeLinecap="round"
        />
        <circle cx="21.6" cy="69.6" r="5.4" fill="#ffb3ac" />
        <circle cx="14.8" cy="60.6" r="3.5" fill="#ffb3ac" opacity="0.65" />
      </svg>
      <span aria-hidden="true" className="bg-linear-to-r from-[#FFD0CB] to-[#FF665E] bg-clip-text text-transparent">
        torvify
      </span>
    </span>
  );
}

/** De to bølgelinjer i kortets højre side. */
export function GiftWaves({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 60" fill="none" strokeLinecap="round" aria-hidden="true" className={className}>
      <path d="M0 30 C 40 10, 70 10, 110 30 S 180 50, 220 30 S 280 12, 300 26" stroke={ROSA} strokeWidth="2" />
      <path d="M0 32 C 35 46, 75 18, 115 32 S 185 14, 225 32 S 285 44, 300 34" stroke={KORAL} strokeWidth="2" />
    </svg>
  );
}

/** Gavekortet: til, hilsen, fra og koden på plum, aktivt eller indløst. */
export function GiftCard({ recipientName, message, fromName, code, state, qr, size = 'md', className }: GiftCardProps) {
  const { t } = useI18n();
  const redeemed = state === 'redeemed';
  return (
    <div className={`@container w-full text-left ${WIDTH[size]} ${className ?? ''}`}>
      <div
        className={`relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden rounded-[4cqw] px-[5.6cqw] py-[5.3cqw] ${redeemed ? 'opacity-60' : ''}`}
        style={{ background: GIFT_PLUM, color: GIFT_CREME }}
      >
        <GiftWaves className="absolute top-[29.5%] -right-[1.6cqw] w-[47cqw] opacity-55" />
        <div className="relative flex items-start justify-between">
          <GiftLogo className="text-[4.7cqw]" />
          <span
            className="rounded-full px-[1.9cqw] py-[0.6cqw] text-[2cqw] leading-tight font-medium"
            style={redeemed ? { border: '1px solid rgba(255,243,240,0.5)' } : { background: KORAL, color: GIFT_PLUM }}
          >
            {redeemed ? t('gifts.card.redeemed') : t('gifts.card.badge')}
          </span>
        </div>
        <div className="relative max-w-[73%]">
          <p className="text-[2.5cqw] opacity-80">{t('gifts.to', { name: recipientName })}</p>
          <p className="mt-[0.6cqw] font-display text-[5cqw] leading-[1.15] font-bold break-words">
            {message || t('gifts.card.defaultMessage')}
          </p>
        </div>
        <div className="relative flex items-end justify-between gap-[2.5cqw]">
          <div className="flex min-w-0 flex-col gap-[0.6cqw]">
            <span className="truncate text-[2.5cqw] opacity-80">{t('gifts.card.from', { name: fromName })}</span>
            <span className="font-mono text-[2.65cqw] tracking-[0.14em]">{code ? formatGiftCode(code) : 'XXXX-XXXX-XXXX'}</span>
          </div>
          {qr && (
            <div className="size-[17.5cqw] shrink-0 rounded-[2.2cqw] p-[1.4cqw]" style={{ background: GIFT_CREME }}>
              <QRCodeSVG
                value={qr}
                bgColor={GIFT_CREME}
                fgColor={GIFT_PLUM}
                className="size-full"
                role="img"
                aria-label={t('gifts.card.qr')}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
