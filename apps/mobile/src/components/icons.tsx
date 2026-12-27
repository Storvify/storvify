import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import {
  ArrowLeftRight,
  AudioLines,
  Baby,
  BookOpen,
  Briefcase,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  Clock,
  Compass,
  Copy,
  CreditCard,
  Ellipsis,
  Flag,
  Gift,
  Headphones,
  Heart,
  Infinity as InfinityIcon,
  Info,
  Keyboard,
  LayoutGrid,
  Library,
  Lightbulb,
  List,
  ListChecks,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  MessageCircleOff,
  Mic,
  Monitor,
  MonitorSmartphone,
  Music,
  Palette,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Shuffle,
  SkipBack,
  SkipForward,
  Smartphone,
  Square,
  SunMoon,
  Tablet,
  Text,
  ToyBrick,
  Trash2,
  Type,
  User,
  UserPlus,
  Users,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { Image } from 'react-native';
import { useTheme } from '../lib/theme';

// Alle ikoner i mobilen går gennem denne fil (docs/STYLEGUIDE.md, "Ikoner").
// Lucide med streg 1.8 som på web; brandlogoer fra Font Awesome, fordi Lucide
// ikke har dem, og react-icons ikke virker i React Native. Googles G skal være
// farvet som på web; assets/google*.png er renderet fra react-icons' FcGoogle,
// samme logo som apps/app bruger.
const lucide = {
  mail: Mail,
  lock: Lock,
  logOut: LogOut,
  book: BookOpen,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  alert: CircleAlert,
  check: Check,
  help: CircleHelp,
  list: List,
  message: MessageCircle,
  mic: Mic,
  pencil: Pencil,
  flag: Flag,
  notSaid: MessageCircleOff,
  plus: Plus,
  close: X,
  chevronUp: ChevronUp,
  chevronDown: ChevronDown,
  heart: Heart,
  users: Users,
  compass: Compass,
  listChecks: ListChecks,
  baby: Baby,
  briefcase: Briefcase,
  music: Music,
  toy: ToyBrick,
  settings: Settings,
  user: User,
  type: Type,
  theme: SunMoon,
  shield: Shield,
  devices: MonitorSmartphone,
  phone: Smartphone,
  tablet: Tablet,
  computer: Monitor,
  camera: Camera,
  // Interviewet.
  keyboard: Keyboard,
  lightbulb: Lightbulb,
  pause: Pause,
  play: Play,
  retry: RotateCcw,
  shuffle: Shuffle,
  switch: ArrowLeftRight,
  // Bogen, læseren og afspilleren.
  audioLines: AudioLines,
  circleCheck: CircleCheck,
  copy: Copy,
  card: CreditCard,
  infinity: InfinityIcon,
  more: Ellipsis,
  gift: Gift,
  headphones: Headphones,
  info: Info,
  clock: Clock,
  grid: LayoutGrid,
  library: Library,
  palette: Palette,
  search: Search,
  skipBack: SkipBack,
  skipForward: SkipForward,
  square: Square,
  text: Text,
  trash: Trash2,
  userPlus: UserPlus,
  offline: WifiOff,
} satisfies Record<string, LucideIcon>;
const brands = { apple: 'apple' } as const;
// Metro skal se filen som et statisk require-kald (som i ui/logo.tsx).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const googleG = require('../../assets/google.png');
// Afspil og pause er fyldte, som på web.
const filled = new Set<IconName>(['play', 'pause']);

export type IconName = keyof typeof lucide | keyof typeof brands | 'google';

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const { colors } = useTheme();
  const tint = color ?? colors.baseContent;
  if (name === 'google') {
    return <Image source={googleG} style={{ width: size, height: size }} />;
  }
  if (name in brands) {
    return <FontAwesome6 name={brands[name as keyof typeof brands]} size={size} color={tint} />;
  }
  const Lucide = lucide[name as keyof typeof lucide];
  return <Lucide size={size} color={tint} strokeWidth={1.8} fill={filled.has(name) ? tint : 'none'} />;
}
