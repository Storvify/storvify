import type { IconBaseProps, IconType } from 'react-icons';
import {
  LuArchive,
  LuMenu,
  LuArchiveRestore,
  LuArrowDown,
  LuArrowUp,
  LuBookmark,
  LuCircle,
  LuCircleCheck,
  LuEllipsis,
  LuFacebook,
  LuHeart,
  LuInstagram,
  LuMessageCircle,
  LuShare2,
  LuThumbsUp,
  LuTrash2,
  LuRotateCw,
  LuExternalLink,
  LuPencil,
  LuStar,
  LuCalendar,
  LuChartNoAxesColumn,
  LuChartPie,
  LuWallet,
  LuGift,
  LuHistory,
  LuUser,
  LuUsers,
  LuInfo,
  LuLanguages,
  LuSend,
  LuTriangleAlert,
  LuVideo,
  LuVolume2,
  LuChevronLeft,
  LuChevronRight,
  LuCircleAlert,
  LuCopy,
  LuListFilter,
  LuCheck,
  LuEye,
  LuEyeOff,
  LuFlag,
  LuGlobe,
  LuImage,
  LuImagePlus,
  LuInbox,
  LuLock,
  LuLogOut,
  LuMail,
  LuMegaphone,
  LuMessageCircleQuestion,
  LuMessageSquareHeart,
  LuMinus,
  LuMoon,
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuPaperclip,
  LuPlus,
  LuReply,
  LuSearch,
  LuShieldCheck,
  LuSparkles,
  LuSun,
  LuUndo2,
  LuX,
} from 'react-icons/lu';

// Alle ikoner kommer fra react-icons (Lucide) med designsystemets streg på 1.8.
// Ikonerne er dekorative: knappen eller linket omkring dem bærer navnet.
function lucide(Icon: IconType) {
  return function StrokeIcon(props: IconBaseProps) {
    return <Icon strokeWidth={1.8} aria-hidden {...props} />;
  };
}

export const ArrowUpIcon = lucide(LuArrowUp);
export const ArrowDownIcon = lucide(LuArrowDown);
export const InfoIcon = lucide(LuInfo);
export const WarningIcon = lucide(LuTriangleAlert);
export const TranslateIcon = lucide(LuLanguages);
export const SendIcon = lucide(LuSend);
export const SpeakerIcon = lucide(LuVolume2);
export const PanelCloseIcon = lucide(LuPanelLeftClose);
export const ImagePlusIcon = lucide(LuImagePlus);
export const PanelOpenIcon = lucide(LuPanelLeftOpen);

export const MenuIcon = lucide(LuMenu);
export const OverviewIcon = lucide(LuChartNoAxesColumn);
export const AnalyticsIcon = lucide(LuChartPie);
export const CostsIcon = lucide(LuWallet);

export const LogoutIcon = lucide(LuLogOut);
export const LanguageIcon = lucide(LuGlobe);
export const SunIcon = lucide(LuSun);
export const MoonIcon = lucide(LuMoon);
export const QuestionsIcon = lucide(LuMessageCircleQuestion);
export const PlusIcon = lucide(LuPlus);
export const MinusIcon = lucide(LuMinus);
export const SearchIcon = lucide(LuSearch);
export const CloseIcon = lucide(LuX);
export const MailIcon = lucide(LuMail);
export const CalendarIcon = lucide(LuCalendar);
export const LockIcon = lucide(LuLock);
export const EyeIcon = lucide(LuEye);
export const EyeOffIcon = lucide(LuEyeOff);
export const ShieldIcon = lucide(LuShieldCheck);
export const AlertIcon = lucide(LuCircleAlert);

export const FeedbackIcon = lucide(LuMessageSquareHeart);
export const FlagIcon = lucide(LuFlag);
export const InboxIcon = lucide(LuInbox);
export const CustomersIcon = lucide(LuUsers);
export const UserIcon = lucide(LuUser);
export const GiftIcon = lucide(LuGift);
export const HistoryIcon = lucide(LuHistory);
export const ReplyIcon = lucide(LuReply);
export const UndoIcon = lucide(LuUndo2);
export const PaperclipIcon = lucide(LuPaperclip);
export const ChevronLeftIcon = lucide(LuChevronLeft);
export const ChevronRightIcon = lucide(LuChevronRight);
export const CopyIcon = lucide(LuCopy);
export const ArchiveIcon = lucide(LuArchive);
export const SparklesIcon = lucide(LuSparkles);
export const RestoreIcon = lucide(LuArchiveRestore);
export const FilterIcon = lucide(LuListFilter);
export const CheckIcon = lucide(LuCheck);
export const MegaphoneIcon = lucide(LuMegaphone);
export const ImageIcon = lucide(LuImage);
export const VideoIcon = lucide(LuVideo);
export const InstagramIcon = lucide(LuInstagram);
export const FacebookIcon = lucide(LuFacebook);
export const HeartIcon = lucide(LuHeart);
export const CommentIcon = lucide(LuMessageCircle);
export const BookmarkIcon = lucide(LuBookmark);
export const LikeIcon = lucide(LuThumbsUp);
export const ShareIcon = lucide(LuShare2);
export const MoreIcon = lucide(LuEllipsis);
export const TrashIcon = lucide(LuTrash2);
export const RetryIcon = lucide(LuRotateCw);
export const ExternalLinkIcon = lucide(LuExternalLink);
export const PencilIcon = lucide(LuPencil);
export const StarIcon = lucide(LuStar);
export const CircleIcon = lucide(LuCircle);
export const CircleCheckIcon = lucide(LuCircleCheck);
