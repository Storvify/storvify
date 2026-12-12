import { ActivityIndicator, View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Text } from './text';

export function Loading({ label }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="progressbar" className="flex-1 items-center justify-center gap-3">
      <ActivityIndicator size="large" color={colors.primary} />
      {label ? <Text variant="bodySm" muted>{label}</Text> : null}
    </View>
  );
}
