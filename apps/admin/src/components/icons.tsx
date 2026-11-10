import type { IconBaseProps, IconType } from 'react-icons';
import {
  LuAnnoyed,
  LuChartNoAxesColumn,
  LuCheck,
  LuChevronLeft,
  LuChevronRight,
  LuCircleAlert,
  LuEye,
  LuEyeOff,
  LuFrown,
  LuGlobe,
  LuInbox,
  LuLaugh,
  LuLock,
  LuLogOut,
  LuMail,
  LuMeh,
  LuMenu,
  LuMessageCircleQuestion,
  LuMessageSquareHeart,
  LuMoon,
  LuPlus,
  LuReply,
  LuSearch,
  LuShieldCheck,
  LuSmile,
  LuSun,
  LuUndo2,
  LuX,
} from 'react-icons/lu';

// Alle ikoner kommer fra react-icons (Lucide) med admins streg på 1.75.
// Ikonerne er dekorative: knappen eller linket omkring dem bærer navnet.
function lucide(Icon: IconType) {
  return function StrokeIcon(props: IconBaseProps) {
    return <Icon strokeWidth={1.75} aria-hidden {...props} />;
  };
}

export const OverviewIcon = lucide(LuChartNoAxesColumn);
export const MenuIcon = lucide(LuMenu);
export const LogoutIcon = lucide(LuLogOut);
export const LanguageIcon = lucide(LuGlobe);
export const SunIcon = lucide(LuSun);
export const MoonIcon = lucide(LuMoon);
export const QuestionsIcon = lucide(LuMessageCircleQuestion);
export const PlusIcon = lucide(LuPlus);
export const SearchIcon = lucide(LuSearch);
export const CloseIcon = lucide(LuX);
export const MailIcon = lucide(LuMail);
export const LockIcon = lucide(LuLock);
export const EyeIcon = lucide(LuEye);
export const EyeOffIcon = lucide(LuEyeOff);
export const ShieldIcon = lucide(LuShieldCheck);
export const AlertIcon = lucide(LuCircleAlert);

export const FeedbackIcon = lucide(LuMessageSquareHeart);
export const InboxIcon = lucide(LuInbox);
export const ReplyIcon = lucide(LuReply);
export const CheckIcon = lucide(LuCheck);
export const UndoIcon = lucide(LuUndo2);
export const ChevronLeftIcon = lucide(LuChevronLeft);
export const ChevronRightIcon = lucide(LuChevronRight);

// Feedbackens fem ansigter, fra Svært (1) til Rigtig godt (5).
export const moodIcons = [LuFrown, LuAnnoyed, LuMeh, LuSmile, LuLaugh].map(lucide);
