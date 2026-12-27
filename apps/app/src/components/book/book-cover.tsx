import type { BookCoverColor } from '@storvify/shared';
import { FitTitle } from './fit-title';

// Omslaget er en tegning som på "Bogen er klar", så titlen følger ikke
// tekststørrelsen. Storvifys S står i hjørnet i stedet for fortælleren, så
// titlen ikke gentages. Bruges ved smagsprøven og i overblikket efter
// interviewet.
export function BookCover({ title, cover }: { title: string; cover: BookCoverColor }) {
  return (
    <div className="flex h-72 items-center justify-center rounded-3xl bg-base-200 lg:h-auto lg:min-h-[340px] lg:flex-1">
      <CoverBook title={title} cover={cover} />
    </div>
  );
}

// Selve bogen uden fladen bag, til et kort med sin egen flade.
export function CoverBook({ title, cover }: { title: string; cover: BookCoverColor }) {
  return (
    <div
      aria-hidden
      className={`flex h-[230px] w-[170px] flex-col rounded-[6px_16px_16px_6px] border-l-8 sv-cover-${cover} px-5 py-6 shadow-[0_18px_40px_-18px_rgba(69,6,42,0.55)] lg:h-[270px] lg:w-[200px]`}
    >
      <FitTitle title={title} className="sv-display text-[24px] leading-[1.1] lg:text-[28px]" />
      <span className="mt-auto flex items-end justify-between">
        <span className="flex gap-1.5">
          <span className="size-[7px] rounded-full bg-(--sv-dot-1)" />
          <span className="size-[7px] rounded-full bg-(--sv-dot-2)" />
        </span>
        <img src="/favicon.png" alt="" className="size-6 lg:size-7" />
      </span>
    </div>
  );
}
