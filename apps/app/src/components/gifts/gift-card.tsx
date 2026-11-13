import { formatGiftCode } from '@storvify/shared';
import type { ReactNode } from 'react';
import logo from '../../assets/logo.png';
import logoS from '../../assets/logo-s.png';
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

// Logoet fra headeren bruges som maske, så formen er den samme overalt og kun
// farverne skifter til den mørke flade. logo-s.png er S'et skåret ud af logo.png.
function masked(src: string, size: string) {
  return {
    maskImage: `url(${src})`,
    maskSize: size,
    maskRepeat: 'no-repeat',
    maskPosition: 'center',
  } as const;
}

/** Storvify-logoet i lys udgave til den mørke flade. Højden følger skriftstørrelsen. */
export function GiftLogo({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Storvify"
      className={`inline-block aspect-[642/171] h-[1.1em] bg-linear-to-r from-[#FFD0CB] to-[#FF665E] ${className ?? ''}`}
      style={masked(logo, 'contain')}
    />
  );
}

/** Det store S fra logoet som vandmærke. */
export function GiftSMark({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute ${className}`}
      style={{ background: GIFT_PINK, ...masked(logoS, 'auto 80%') }}
    />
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
  // Står nederst til højre på kortet.
  code?: string;
  size?: keyof typeof WIDTH;
  // Kortet ligger stille og vipper ikke efter musen.
  still?: boolean;
  className?: string;
}

/** Gavekortet i appen: forsiden af gavebeviset, aktivt eller indløst. */
export function GiftCard({
  recipientName,
  fromName,
  state,
  code,
  size = 'md',
  still,
  className,
}: GiftCardProps) {
  return (
    // daisyUI hover-3d: kortet vipper efter musen. De otte tomme div'er er
    // felterne, der fanger musens position. Rammen er containeren (cqw), så
    // også kortets hjørner skalerer med bredden.
    <div
      className={`@container ${still ? '' : 'hover-3d'} w-full text-left ${WIDTH[size]} ${className ?? ''}`}
    >
      <div
        // Roligere end daisyUI's standard (10 grader og 1.05 i zoom).
        className={`relative aspect-[16/10] w-full overflow-hidden rounded-[3.75cqw] [transform:rotate3d(var(--transform),0,4deg)] [.hover-3d:hover>&]:scale-[1.02]`}
        style={{ background: GIFT_FRONT, color: GIFT_CREME }}
      >
        <GiftFace
          recipientName={recipientName}
          fromName={fromName}
          redeemed={state === 'redeemed'}
          aside={
            code && (
              <span className="shrink-0 font-mono text-[2.65cqw] font-bold tracking-[0.1em]">
                {formatGiftCode(code)}
              </span>
            )
          }
        />
      </div>
      {!still && Array.from({ length: 8 }, (_, i) => <div key={i} />)}
    </div>
  );
}
