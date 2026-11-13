import {
  BackIcon,
  ChevronDownIcon,
  ForwardIcon,
  HeadphonesIcon,
  ListIcon,
  NextIcon,
  PauseIcon,
  PreviousIcon,
  TextIcon,
} from '@/components/icons';

// Lydbogsafspilleren, som den ser ud åben på en telefon (designet
// "Lydbogsafspiller", Mobil · Afspiller åben, Lyt). Tegnet i designets egne mål
// (390 px bred) og skaleret ned, så den passer i daisyUI's telefon på 300 px.

export interface PhonePlayerText {
  playingFrom: string;
  listen: string;
  text: string;
  chapterTitle: string;
  chapterMeta: string;
  showText: string;
  // Linjen, der læses op nu, og den næste.
  lines: readonly string[];
}

// Skærmen inde i telefonen er 278 px bred: 300 minus kant og luft.
const SCALE = 278 / 390;
const SOFT = 'text-[rgba(252,246,234,0.8)]';

export function PhonePlayer({ t, bookTitle }: { t: PhonePlayerText; bookTitle: string }) {
  return (
    <div
      className="flex h-[860px] w-[390px] origin-top-left flex-col bg-[#45062A] pt-12 text-[#FCF6EA]"
      style={{ transform: `scale(${SCALE})` }}
    >
      <div className="flex items-center justify-between px-2 py-1">
        <span className="flex size-11 items-center justify-center">
          <ChevronDownIcon className="size-[26px]" />
        </span>
        <div className="flex flex-col items-center text-center">
          <span className={`text-[13px] font-medium tracking-[0.12em] uppercase ${SOFT}`}>
            {t.playingFrom}
          </span>
          <span className="text-[15px] font-bold">{bookTitle}</span>
        </div>
        <span className="flex size-11 items-center justify-center">
          <ListIcon className="size-6" />
        </span>
      </div>

      <div className="flex justify-center pt-1 pb-2">
        <div className="flex gap-1 rounded-[22px] bg-[rgba(252,246,234,0.1)] p-1">
          <span className="flex h-9 items-center gap-1.5 rounded-[18px] bg-[#FCF6EA] px-5 text-[15px] font-bold text-[#45062A]">
            <HeadphonesIcon className="size-[18px]" />
            {t.listen}
          </span>
          <span className={`flex h-9 items-center gap-1.5 px-5 text-[15px] font-bold ${SOFT}`}>
            <TextIcon className="size-[18px]" />
            {t.text}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-5 px-6 pt-2 pb-6">
        <div className="flex size-[248px] flex-col justify-between self-center rounded-[24px] bg-[#FCF6EA] p-6 text-[#45062A]">
          <span className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-[#FF665E]" />
            <span className="size-2.5 rounded-full bg-[#45062A]" />
          </span>
          <span className="font-display text-[30px] leading-[1.1] font-bold">{bookTitle}</span>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-[22px] font-bold">{t.chapterTitle}</span>
          <span className={`text-[15px] ${SOFT}`}>{t.chapterMeta}</span>
        </div>

        <div className="flex flex-col gap-2">
          <div className="relative h-1 rounded-full bg-[rgba(252,246,234,0.2)]">
            <span className="absolute inset-y-0 left-0 w-[66%] rounded-full bg-[#FF665E]" />
            <span className="absolute -top-1.5 left-[calc(66%-8px)] size-4 rounded-full bg-[#FCF6EA]" />
          </div>
          <div className={`flex justify-between text-[13px] ${SOFT}`}>
            <span>12:14</span>
            <span>-6:10</span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="flex size-12 items-center justify-center">
            <BackIcon className="size-7" />
          </span>
          <span className="flex size-12 items-center justify-center">
            <PreviousIcon className="size-7" />
          </span>
          <span className="flex size-[72px] items-center justify-center rounded-full bg-[#FCF6EA] text-[#45062A]">
            <PauseIcon className="size-[30px]" />
          </span>
          <span className="flex size-12 items-center justify-center">
            <NextIcon className="size-7" />
          </span>
          <span className="flex size-12 items-center justify-center">
            <ForwardIcon className="size-7" />
          </span>
        </div>

        <div className="flex flex-col gap-2.5 rounded-[24px] bg-[rgba(252,246,234,0.1)] p-5">
          <span className={`flex justify-between text-[13px] font-medium ${SOFT}`}>
            <span className="tracking-[0.12em] uppercase">{t.text}</span>
            <span>{t.showText}</span>
          </span>
          <span className="text-xl leading-[1.35] font-bold">{t.lines[0]}</span>
          <span className="text-xl leading-[1.35] font-bold text-[rgba(252,246,234,0.62)]">
            {t.lines[1]}
          </span>
        </div>
      </div>
    </div>
  );
}
