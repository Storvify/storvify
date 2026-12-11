import { LogoS } from '@/components/wordmark';
import { LOGO } from '@/lib/brand';
import type { content } from '@/lib/content';

// Kortets faste tekster (titel, til, fra og sloganet). Kun typen hentes, så
// modalen kan bruge kortet uden at tage content.ts med til browseren.
export type GiftCardText = (typeof content)['da']['giftPage']['card'];

// Gavebeviset, som det ser ud i appen (apps/app, components/gifts/gift-card.tsx):
// forsiden "Aftenrød" med logoet, sloganet, til og fra, og koden nederst til
// højre. Alt skaleres med kortets bredde (cqw). Gavesiden viser et eksempel,
// indløs-modalen det rigtige kort. className placerer kortet (bredde, hældning).
const GIFT_FRONT = 'linear-gradient(160deg, #45062A 0%, #45062A 40%, #A01C47 85%, #C4234F 110%)';

export function GiftCard({
  text: card,
  toName,
  fromName,
  code,
  label,
  className = '',
}: {
  text: GiftCardText;
  toName: string;
  fromName: string;
  code: string;
  label: string;
  className?: string;
}) {
  return (
    <div role="img" aria-label={label} className={`@container w-full ${className}`}>
      {/* daisyUI hover-3d som i appen: kortet vipper efter musen, roligere end
          standarden (4 grader og 1.02 i zoom). De otte tomme div'er er felterne,
          der fanger musens position. */}
      <div className="hover-3d w-full">
        <div
          // Den tynde lyse kant skiller kortet fra sidens bordeaux top.
          className="relative aspect-[16/10] w-full overflow-hidden rounded-[3.75cqw] text-[#FCF6EA] shadow-[0_40px_60px_-30px_rgba(0,0,0,0.6)] ring-1 ring-[#FCF6EA]/25 [transform:rotate3d(var(--transform),0,4deg)] [.hover-3d:hover>&]:scale-[1.02]"
          style={{ background: GIFT_FRONT }}
        >
          {/* Det store S fra logoet som vandmærke. */}
          <LogoS
            className="absolute -top-[6.25cqw] -right-[23.4cqw] size-[72cqw] opacity-[0.08]"
            viewBox="-10 -5 110 110"
            stroke="#FFD0CB"
            dotOpacity={1}
          />
          <div className="relative flex h-full flex-col justify-between px-[6.9cqw] py-[6.25cqw]">
            <div className="flex items-center justify-between">
              {/* Logoet som maske, så det får den lyse gradient til mørk flade. */}
              <span
                className="inline-block aspect-[711/212] h-[1.1em] bg-linear-to-r from-[#FFD0CB] to-[#FF665E] text-[4.4cqw]"
                style={{
                  maskImage: `url(${LOGO})`,
                  maskSize: 'contain',
                  maskRepeat: 'no-repeat',
                  maskPosition: 'center',
                }}
              />
              <span className="text-[2cqw] font-medium tracking-[0.12em] text-[#FFD0CB] uppercase">
                {card.title}
              </span>
            </div>
            <div className="flex max-w-[74%] flex-col gap-[1.6cqw]">
              <span className="text-[2.8cqw] text-[#FFD0CB]">
                {card.to} {toName}
              </span>
              <p className="text-[6.9cqw] leading-[1.06] tracking-[-0.03em]">
                {card.slogan1}
                <br />
                <span className="bg-linear-to-r from-[#FFD0CB] via-[#FF8A80] via-60% to-[#FF665E] bg-clip-text font-medium text-transparent">
                  {card.slogan2}
                </span>
              </p>
            </div>
            <div className="flex items-end justify-between gap-[2.5cqw]">
              <span className="min-w-0 truncate text-[2.65cqw] opacity-80">
                {card.from} {fromName}
              </span>
              <span className="shrink-0 font-mono text-[2.65cqw] font-bold tracking-[0.1em]">
                {code}
              </span>
            </div>
          </div>
        </div>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} />
        ))}
      </div>
    </div>
  );
}
