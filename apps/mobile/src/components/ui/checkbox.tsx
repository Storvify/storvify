import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Icon } from '../icons';

// Fluebenet som på web (checkbox-primary): en boks med kant, udfyldt i primary
// med et hak, når det er sat. Hele rækken kan trykkes, så målet er stort nok.
// Et link i teksten (Text med onPress) fanger sit eget tryk.
export function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      className="min-h-12 flex-row items-start gap-3"
    >
      <View
        className={`mt-0.5 size-6 items-center justify-center rounded-[6px] border ${checked ? 'border-primary bg-primary' : 'border-field bg-base-100'}`}
      >
        {checked ? <Icon name="check" size={16} color={colors.primaryContent} /> : null}
      </View>
      <View className="flex-1">{children}</View>
    </Pressable>
  );
}
