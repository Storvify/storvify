import type { IconBaseProps, IconType } from 'react-icons';
import { FaLinkedin } from 'react-icons/fa6';
import {
  LuBookOpen,
  LuCheck,
  LuClock,
  LuGlobe,
  LuHeart,
  LuHouse,
  LuLock,
  LuMenu,
  LuMic,
  LuPenLine,
  LuPlay,
  LuShield,
  LuSmartphone,
  LuTrash,
  LuX,
} from 'react-icons/lu';
import { SiBluesky, SiInstagram, SiThreads, SiX } from 'react-icons/si';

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
export const PhoneIcon = lucide(LuSmartphone);
export const CloseIcon = lucide(LuX);

// Afspilningsknappen er fyldt, ikke streg.
export function PlayIcon(props: IconBaseProps) {
  return <LuPlay fill="currentColor" aria-hidden {...props} />;
}

export const InstagramIcon = brand(SiInstagram);
export const BlueskyIcon = brand(SiBluesky);
export const XIcon = brand(SiX);
export const ThreadsIcon = brand(SiThreads);
export const LinkedInIcon = brand(FaLinkedin);
