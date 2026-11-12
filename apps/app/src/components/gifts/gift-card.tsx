import { formatGiftCode } from '@storvify/shared';
import { useId, type ReactNode } from 'react';
import { useI18n } from '../../i18n/i18n';

// Gavekortet er et fast motiv fra designet ("Gavebevis - final"), så farverne
// står her og følger ikke temaet. Alt skaleres med fladens bredde (cqw), så
// kortet og A5-printet ser ens ud i alle størrelser.
export const GIFT_PLUM = '#45062A';
export const GIFT_CREME = '#FCF6EA';
export const GIFT_PINK = '#FFD0CB';
// Forsiden "Aftenrød".
export const GIFT_FRONT = `linear-gradient(160deg, ${GIFT_PLUM} 0%, ${GIFT_PLUM} 40%, #A01C47 85%, #C4234F 110%)`;

const WIDTH = { sm: 'max-w-[240px]', md: 'max-w-[400px]', lg: 'max-w-[640px]' } as const;

/** Storvify-logoet i lys udgave til den mørke flade. */
export function GiftLogo({ className }: { className?: string }) {
  const id = useId();
  return (
    <span
      role="img"
      aria-label="Storvify"
      className={`inline-flex items-end font-display leading-none font-bold ${className ?? ''}`}
    >
      <svg
        viewBox="12.5 10.5 65 79.5"
        aria-hidden="true"
        className="mr-[0.01em] mb-[0.02em] h-[0.9em] w-auto"
      >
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
      <span
        aria-hidden="true"
        className="bg-linear-to-r from-[#FFD0CB] to-[#FF665E] bg-clip-text text-transparent"
      >
        torvify
      </span>
    </span>
  );
}

/** Det store S fra logoet som vandmærke. */
export function GiftSMark({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className={`absolute ${className}`}>
      <path
        d="M 72 25 C 66 17, 55 14, 45 15.5 C 32 17.5, 26 28, 31.5 37 C 37 46, 63 47.5, 69 58.5 C 75 69.5, 67 83.5, 51.5 84.5 C 42 85, 35 82, 30 77.5"
        fill="none"
        stroke={GIFT_PINK}
        strokeWidth="12.5"
        strokeLinecap="round"
      />
      <circle cx="21.6" cy="69.6" r="5.4" fill={GIFT_PINK} />
      <circle cx="14.8" cy="60.6" r="3.5" fill={GIFT_PINK} opacity="0.65" />
    </svg>
  );
}

export interface GiftFaceProps {
  recipientName: string;
  fromName: string;
  // Indløst: farverne bliver, og "Gavebevis" øverst til højre bliver en tydelig "Indløst".
  redeemed?: boolean;
  // Nederst til højre, fx "Vend kortet" på printet.
  aside?: ReactNode;
}

/** Forsidens indhold: S-mærket, logoet, til, sloganet og fra. Fladen og formatet giver den, der bruger den. */
export function GiftFace({ recipientName, fromName, redeemed, aside }: GiftFaceProps) {
  const { t } = useI18n();
  return (
    <>
      <GiftSMark className="-top-[6.25cqw] -right-[23.4cqw] size-[72cqw] opacity-[0.08]" />
      <div className="relative flex h-full flex-col justify-between px-[6.9cqw] py-[6.25cqw]">
        <div className="flex items-center justify-between">
          <GiftLogo className="text-[4.4cqw]" />
          {redeemed ? (
            <span
              className="rounded-full px-[2.2cqw] py-[0.9cqw] text-[2.2cqw] leading-none font-bold tracking-[0.12em] uppercase"
              style={{ background: GIFT_PINK, color: GIFT_PLUM }}
            >
              {t('gifts.card.redeemed')}
            </span>
          ) : (
            <span
              className="text-[2cqw] font-medium tracking-[0.12em] uppercase"
              style={{ color: GIFT_PINK }}
            >
              {t('gifts.card.badge')}
            </span>
          )}
        </div>
        <div className="flex max-w-[74%] flex-col gap-[1.6cqw]">
          <span className="text-[2.8cqw]" style={{ color: GIFT_PINK }}>
            {t('gifts.to', { name: recipientName })}
          </span>
          {/* Sloganet står altid på kortet, delt efter "fortjener". */}
          <p className="text-[6.9cqw] leading-[1.06] tracking-[-0.03em]">
            {t('gifts.card.slogan1')}
            <br />
            <span className="bg-linear-to-r from-[#FFD0CB] via-[#FF8A80] via-60% to-[#FF665E] bg-clip-text font-medium text-transparent">
              {t('gifts.card.slogan2')}
            </span>
          </p>
        </div>
        <div className="flex items-end justify-between gap-[2.5cqw]">
          <span className="min-w-0 truncate text-[2.65cqw] opacity-80">
            {t('gifts.card.from', { name: fromName })}
          </span>
          {aside}
        </div>
      </div>
    </>
  );
}

export interface GiftCardProps {
  recipientName: string;
  fromName: string;
  state: 'active' | 'redeemed';
  // Vises under kortet; forsiden har ingen kode.
  code?: string;
  size?: keyof typeof WIDTH;
  className?: string;
}

/** Gavekortet i appen: forsiden af gavebeviset, aktivt eller indløst. */
export function GiftCard({
  recipientName,
  fromName,
  state,
  code,
  size = 'md',
  className,
}: GiftCardProps) {
  return (
    <div className={`flex w-full flex-col gap-2 text-left ${WIDTH[size]} ${className ?? ''}`}>
      <div
        className={`@container relative aspect-[16/10] w-full overflow-hidden rounded-[24px]`}
        style={{ background: GIFT_FRONT, color: GIFT_CREME }}
      >
        <GiftFace
          recipientName={recipientName}
          fromName={fromName}
          redeemed={state === 'redeemed'}
        />
      </div>
      {code && (
        <span className="sv-muted font-mono text-15 tracking-[0.14em]">{formatGiftCode(code)}</span>
      )}
    </div>
  );
}
