import type { IconBaseProps, IconType } from 'react-icons';
import { FcGoogle } from 'react-icons/fc';
import {
  LuAnnoyed,
  LuArrowLeft,
  LuBookOpen,
  LuCheck,
  LuChevronLeft,
  LuChevronRight,
  LuCircleCheck,
  LuCircleHelp,
  LuCreditCard,
  LuDownload,
  LuEllipsis,
  LuFrown,
  LuGift,
  LuHeadphones,
  LuHeart,
  LuInfo,
  LuKeyboard,
  LuLaugh,
  LuLock,
  LuLogOut,
  LuMail,
  LuMeh,
  LuMessageCircle,
  LuMic,
  LuPause,
  LuPencil,
  LuPlay,
  LuPlus,
  LuReceipt,
  LuRotateCcw,
  LuSend,
  LuSettings,
  LuShield,
  LuSmile,
  LuSquare,
  LuTrash2,
  LuType,
  LuUser,
  LuUserPlus,
  LuUsers,
  LuWifiOff,
  LuX,
} from 'react-icons/lu';
import { SiApple } from 'react-icons/si';

// Alle ikoner kommer fra react-icons. Lucide får designsystemets streg på 1.8.
// Ikonerne er dekorative: knappen eller linket omkring dem bærer navnet.
function lucide(Icon: IconType) {
  return function StrokeIcon(props: IconBaseProps) {
    return <Icon strokeWidth={1.8} aria-hidden {...props} />;
  };
}

export const PlusIcon = lucide(LuPlus);
export const MicIcon = lucide(LuMic);
export const GiftIcon = lucide(LuGift);
export const BookOpenIcon = lucide(LuBookOpen);
export const ReceiptIcon = lucide(LuReceipt);
export const CardIcon = lucide(LuCreditCard);
export const SettingsIcon = lucide(LuSettings);
export const UserPlusIcon = lucide(LuUserPlus);
export const LogOutIcon = lucide(LuLogOut);
export const TypeIcon = lucide(LuType);
export const CheckIcon = lucide(LuCheck);
export const ChevronLeftIcon = lucide(LuChevronLeft);
export const ChevronRightIcon = lucide(LuChevronRight);
export const ArrowLeftIcon = lucide(LuArrowLeft);
export const UserIcon = lucide(LuUser);
export const HeartIcon = lucide(LuHeart);
export const UsersIcon = lucide(LuUsers);
export const CircleCheckIcon = lucide(LuCircleCheck);
export const XIcon = lucide(LuX);
export const SquareIcon = lucide(LuSquare);
export const MoreIcon = lucide(LuEllipsis);
export const HelpIcon = lucide(LuCircleHelp);
export const MailIcon = lucide(LuMail);
export const PencilIcon = lucide(LuPencil);
export const MessageIcon = lucide(LuMessageCircle);
export const DownloadIcon = lucide(LuDownload);
export const TrashIcon = lucide(LuTrash2);
export const LockIcon = lucide(LuLock);
export const ShieldIcon = lucide(LuShield);
export const SendIcon = lucide(LuSend);
export const InfoIcon = lucide(LuInfo);
export const KeyboardIcon = lucide(LuKeyboard);
export const HeadphonesIcon = lucide(LuHeadphones);
export const RetryIcon = lucide(LuRotateCcw);
export const OfflineIcon = lucide(LuWifiOff);

// Afspilningsknappen er fyldt, ikke streg.
export function PlayIcon(props: IconBaseProps) {
  return <LuPlay fill="currentColor" aria-hidden {...props} />;
}

export function PauseIcon(props: IconBaseProps) {
  return <LuPause fill="currentColor" aria-hidden {...props} />;
}

// Udbydernes egne mærker. Google og Apple kræver deres logo uændret på login-knapper.
export function GoogleIcon(props: IconBaseProps) {
  return <FcGoogle aria-hidden {...props} />;
}

export function AppleIcon(props: IconBaseProps) {
  return <SiApple aria-hidden {...props} />;
}

// Ansigterne på feedbacksiden, fra Svært (1) til Rigtig godt (5).
const moods = [LuFrown, LuAnnoyed, LuMeh, LuSmile, LuLaugh];

export function MoodIcon({ rating, ...props }: IconBaseProps & { rating: number }) {
  const Mood = moods[rating - 1] ?? LuMeh;
  return <Mood strokeWidth={1.8} aria-hidden {...props} />;
}
