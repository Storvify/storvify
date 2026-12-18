import { Pressable, View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Icon, type IconName } from '../icons';
import { Text } from './text';
import { Loader } from './loader';

// Knapper er piller uden kant (docs/STYLEGUIDE.md, "Knapper"). En knap skiller
// sig ud med sin flade: primary til den vigtigste handling, soft til andre,
// ghost til Annullér og Tilbage, error til destruktive handlinger.
const surface = {
  primary: { box: 'bg-primary', text: 'text-primary-content' },
  soft: { box: 'bg-base-200', text: 'text-base-content' },
  ghost: { box: 'bg-transparent', text: 'text-base-content' },
  error: { box: 'bg-error', text: 'text-error-content' },
} as const;

export type ButtonVariant = keyof typeof surface;

export function Button({
  variant = 'primary',
  label,
  onPress,
  loading = false,
  disabled = false,
  icon,
  className = '',
}: {
  variant?: ButtonVariant;
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  className?: string;
}) {
  const { colors } = useTheme();
  const tint = {
    primary: colors.primaryContent,
    soft: colors.baseContent,
    ghost: colors.baseContent,
    error: colors.errorContent,
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: loading }}
      disabled={off}
      onPress={onPress}
      className={`min-h-12 flex-row items-center justify-center gap-2 rounded-field px-6 active:opacity-80 ${surface[variant].box} ${off ? 'opacity-60' : ''} ${className}`}
    >
      {loading ? <Loader size={20} label={false} /> : icon ? <Icon name={icon} size={20} color={tint} /> : null}
      <View>
        <Text variant="body" className={`font-sans-medium ${surface[variant].text}`}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
