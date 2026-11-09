import type { IconBaseProps, IconType } from 'react-icons';
import {
  LuChartNoAxesColumn,
  LuCircleAlert,
  LuEye,
  LuEyeOff,
  LuGlobe,
  LuLock,
  LuLogOut,
  LuMail,
  LuMenu,
  LuMessageCircleQuestion,
  LuMoon,
  LuPlus,
  LuSearch,
  LuShieldCheck,
  LuSun,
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
