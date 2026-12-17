import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Icon } from '../../components/icons';
import { useTheme } from '../../lib/theme';

/**
 * Én række i tråden (webbens ThreadRow): margenen med mærket (spørgsmål,
 * mikrofon for indtalt, blyant for skrevet) og stregen ned til næste række.
 */
export function ThreadRow({
  kind,
  line = false,
  children,
}: {
  kind: 'voice' | 'text' | 'question';
  line?: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const mark = {
    question: { box: 'bg-base-content', icon: 'help', color: colors.base100 },
    voice: { box: 'bg-primary/10', icon: 'mic', color: colors.primary },
    text: { box: 'border border-base-300', icon: 'pencil', color: colors.baseContent },
  } as const;
  const { box, icon, color } = mark[kind];
  return (
    <View className="flex-row gap-3">
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="w-8 items-center"
      >
        <View className={`h-8 w-8 items-center justify-center rounded-full ${box}`}>
          <Icon name={icon} size={16} color={color} />
        </View>
        {line ? <View className="w-px flex-1 bg-base-300" /> : null}
      </View>
      <View className="min-w-0 flex-1">{children}</View>
    </View>
  );
}
