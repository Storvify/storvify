import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { BookOpen, ChevronRight, CircleAlert, Lock, LogOut, Mail, type LucideIcon } from 'lucide-react-native';
import { useTheme } from '../lib/theme';

// Alle ikoner i mobilen går gennem denne fil (docs/STYLEGUIDE.md, "Ikoner").
// Lucide med streg 1.8 som på web; brandlogoer fra Font Awesome, fordi Lucide
// ikke har dem, og react-icons ikke virker i React Native.
const lucide = {
  mail: Mail,
  lock: Lock,
  logOut: LogOut,
  book: BookOpen,
  chevronRight: ChevronRight,
  alert: CircleAlert,
} satisfies Record<string, LucideIcon>;
const brands = { apple: 'apple', google: 'google' } as const;

export type IconName = keyof typeof lucide | keyof typeof brands;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const { colors } = useTheme();
  const tint = color ?? colors.baseContent;
  if (name in brands) {
    return <FontAwesome6 name={brands[name as keyof typeof brands]} size={size} color={tint} />;
  }
  const Lucide = lucide[name as keyof typeof lucide];
  return <Lucide size={size} color={tint} strokeWidth={1.8} />;
}
