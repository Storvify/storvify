import type { IconBaseProps, IconType } from 'react-icons';
import {
  LuAlignLeft,
  LuBookOpen,
  LuCheck,
  LuChevronDown,
  LuChevronRight,
  LuClock,
  LuGift,
  LuGlobe,
  LuHeadphones,
  LuHeart,
  LuHouse,
  LuList,
  LuLock,
  LuMenu,
  LuMic,
  LuPause,
  LuPenLine,
  LuPlay,
  LuRotateCcw,
  LuRotateCw,
  LuSend,
  LuShield,
  LuShuffle,
  LuSkipBack,
  LuSkipForward,
  LuSmartphone,
  LuTrash,
  LuX,
} from 'react-icons/lu';
import { TbRewindBackward15, TbRewindForward15 } from 'react-icons/tb';
import { SiBluesky, SiFacebook, SiInstagram, SiThreads, SiX } from 'react-icons/si';

// Alle ikoner kommer fra react-icons. Lucide får designsystemets streg på 1.8.
// Ikonerne er dekorative: knappen eller linket omkring dem bærer navnet.
function lucide(Icon: IconType) {
  return function StrokeIcon(props: IconBaseProps) {
    return <Icon strokeWidth={1.8} aria-hidden {...props} />;
  };
}

function brand(Icon: IconType) {
  return function BrandIcon(props: IconBaseProps) {
    return <Icon aria-hidden {...props} />;
  };
}

export const MicIcon = lucide(LuMic);
export const BookIcon = lucide(LuBookOpen);
export const HeartIcon = lucide(LuHeart);
export const ShieldIcon = lucide(LuShield);
export const PenIcon = lucide(LuPenLine);
export const LockIcon = lucide(LuLock);
export const GlobeIcon = lucide(LuGlobe);
export const HomeIcon = lucide(LuHouse);
export const TrashIcon = lucide(LuTrash);
export const MenuIcon = lucide(LuMenu);
export const CheckIcon = lucide(LuCheck);
export const ClockIcon = lucide(LuClock);
export const GiftIcon = lucide(LuGift);
export const PhoneIcon = lucide(LuSmartphone);
export const CloseIcon = lucide(LuX);
// Lydbogsafspilleren i telefonen på forsiden.
export const ChevronDownIcon = lucide(LuChevronDown);
export const ChevronRightIcon = lucide(LuChevronRight);
export const ListIcon = lucide(LuList);
export const HeadphonesIcon = lucide(LuHeadphones);
export const TextIcon = lucide(LuAlignLeft);
export const BackIcon = lucide(LuRotateCcw);
export const ForwardIcon = lucide(LuRotateCw);
// Lucide har ikke spoleikoner med tal, så de kommer fra Tabler.
export const Back15Icon = lucide(TbRewindBackward15);
export const Forward15Icon = lucide(TbRewindForward15);
export const ShuffleIcon = lucide(LuShuffle);
export const SendIcon = lucide(LuSend);
export const PreviousIcon = lucide(LuSkipBack);
export const NextIcon = lucide(LuSkipForward);

// Afspilningsknappen er fyldt, ikke streg.
export function PlayIcon(props: IconBaseProps) {
  return <LuPlay fill="currentColor" aria-hidden {...props} />;
}
export function PauseIcon(props: IconBaseProps) {
  return <LuPause fill="currentColor" aria-hidden {...props} />;
}

export const InstagramIcon = brand(SiInstagram);
export const BlueskyIcon = brand(SiBluesky);
export const XIcon = brand(SiX);
export const ThreadsIcon = brand(SiThreads);
export const FacebookIcon = brand(SiFacebook);
