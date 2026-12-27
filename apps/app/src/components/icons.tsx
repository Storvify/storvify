import type { IconBaseProps, IconType } from 'react-icons';
import { FcGoogle } from 'react-icons/fc';
import {
  LuArrowLeft,
  LuBaby,
  LuBookOpen,
  LuBriefcase,
  LuCamera,
  LuMusic,
  LuToyBrick,
  LuCalendar,
  LuSearch,
  LuMapPin,
  LuCheck,
  LuChevronLeft,
  LuChevronRight,
  LuChevronUp,
  LuChevronDown,
  LuSkipBack,
  LuSkipForward,
  LuText,
  LuAudioLines,
  LuPaperclip,
  LuCircleAlert,
  LuClock,
  LuCircleCheck,
  LuCircleHelp,
  LuCompass,
  LuCopy,
  LuCreditCard,
  LuDownload,
  LuEllipsis,
  LuGripVertical,
  LuGift,
  LuHeadphones,
  LuInfinity,
  LuHeart,
  LuInfo,
  LuKeyboard,
  LuLightbulb,
  LuListChecks,
  LuLayoutGrid,
  LuList,
  LuLock,
  LuLogOut,
  LuMaximize,
  LuMail,
  LuMessageCircle,
  LuMic,
  LuMinimize,
  LuMonitor,
  LuMonitorSmartphone,
  LuSunMoon,
  LuPalette,
  LuPause,
  LuPencil,
  LuFlag,
  LuMessageCircleOff,
  LuPlay,
  LuPlus,
  LuPrinter,
  LuReceipt,
  LuRotateCcw,
  LuSend,
  LuSettings,
  LuShield,
  LuSmartphone,
  LuSquare,
  LuTablet,
  LuTrash2,
  LuType,
  LuUser,
  LuUserPlus,
  LuUsers,
  LuVolume1,
  LuVolume2,
  LuVolumeX,
  LuWifiOff,
  LuX,
  LuShuffle,
  LuArrowLeftRight,
} from 'react-icons/lu';
import { SiApple } from 'react-icons/si';
import { TbBooks, TbRewindBackward15, TbRewindForward15 } from 'react-icons/tb';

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
export const CompassIcon = lucide(LuCompass);
export const ListChecksIcon = lucide(LuListChecks);
export const ListIcon = lucide(LuList);
export const GridIcon = lucide(LuLayoutGrid);
export const VolumeIcon = lucide(LuVolume2);
export const VolumeLowIcon = lucide(LuVolume1);
export const VolumeOffIcon = lucide(LuVolumeX);
export const MaximizeIcon = lucide(LuMaximize);
export const MinimizeIcon = lucide(LuMinimize);
export const ReceiptIcon = lucide(LuReceipt);
export const CardIcon = lucide(LuCreditCard);
export const SettingsIcon = lucide(LuSettings);
export const UserPlusIcon = lucide(LuUserPlus);
export const LogOutIcon = lucide(LuLogOut);
export const TypeIcon = lucide(LuType);
export const CheckIcon = lucide(LuCheck);
export const CopyIcon = lucide(LuCopy);
export const ChevronLeftIcon = lucide(LuChevronLeft);
export const ChevronRightIcon = lucide(LuChevronRight);
export const ChevronUpIcon = lucide(LuChevronUp);
export const GripIcon = lucide(LuGripVertical);
export const ArrowLeftIcon = lucide(LuArrowLeft);
export const UserIcon = lucide(LuUser);
export const CameraIcon = lucide(LuCamera);
export const HeartIcon = lucide(LuHeart);
export const UsersIcon = lucide(LuUsers);
export const CircleCheckIcon = lucide(LuCircleCheck);
export const XIcon = lucide(LuX);
export const SquareIcon = lucide(LuSquare);
export const MoreIcon = lucide(LuEllipsis);
export const HelpIcon = lucide(LuCircleHelp);
export const AlertIcon = lucide(LuCircleAlert);
export const ClockIcon = lucide(LuClock);
export const MailIcon = lucide(LuMail);
export const PencilIcon = lucide(LuPencil);
export const FlagIcon = lucide(LuFlag);
export const NotSaidIcon = lucide(LuMessageCircleOff);
export const MessageIcon = lucide(LuMessageCircle);
export const DownloadIcon = lucide(LuDownload);
export const TrashIcon = lucide(LuTrash2);
export const LockIcon = lucide(LuLock);
export const ShieldIcon = lucide(LuShield);
export const SendIcon = lucide(LuSend);
export const PaperclipIcon = lucide(LuPaperclip);
export const InfoIcon = lucide(LuInfo);
export const KeyboardIcon = lucide(LuKeyboard);
export const LightbulbIcon = lucide(LuLightbulb);
export const HeadphonesIcon = lucide(LuHeadphones);
export const InfinityIcon = lucide(LuInfinity);
export const RetryIcon = lucide(LuRotateCcw);
export const ShuffleIcon = lucide(LuShuffle);
export const SwitchIcon = lucide(LuArrowLeftRight);
export const OfflineIcon = lucide(LuWifiOff);
export const DevicesIcon = lucide(LuMonitorSmartphone);
export const ComputerIcon = lucide(LuMonitor);
export const ThemeIcon = lucide(LuSunMoon);
export const PaletteIcon = lucide(LuPalette);
export const PhoneIcon = lucide(LuSmartphone);
export const TabletIcon = lucide(LuTablet);
export const PrinterIcon = lucide(LuPrinter);
export const CalendarIcon = lucide(LuCalendar);
export const SearchIcon = lucide(LuSearch);
export const MapPinIcon = lucide(LuMapPin);
// Perioderne i "Ét kapitel af livet" (period-picker.tsx).
export const ToyIcon = lucide(LuToyBrick);
export const MusicIcon = lucide(LuMusic);
export const BriefcaseIcon = lucide(LuBriefcase);
export const BabyIcon = lucide(LuBaby);
export const ChevronDownIcon = lucide(LuChevronDown);
export const SkipBackIcon = lucide(LuSkipBack);
export const SkipForwardIcon = lucide(LuSkipForward);
// Spol 15 sekunder: Tabler har tallet i ikonet, det har Lucide ikke.
export const Back15Icon = lucide(TbRewindBackward15);
export const Forward15Icon = lucide(TbRewindForward15);
// Biblioteket: bundmenuen og knapper, der går til biblioteket.
export const BooksIcon = lucide(TbBooks);
export const TextIcon = lucide(LuText);
export const AudioLinesIcon = lucide(LuAudioLines);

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
