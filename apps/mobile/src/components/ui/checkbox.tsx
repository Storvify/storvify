import { tokens } from '@storvify/shared';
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
  const { colors, palette } = useTheme();
  // Felternes kant er for svag i lyst tema til en tom boks, så dér bruges den fra høj kontrast.
  const edge = palette === 'light' ? tokens.colors.contrast.fieldBorder : colors.fieldBorder;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      className="min-h-12 flex-row items-start gap-3"
    >
      <View
        className={`mt-0.5 size-6 items-center justify-center rounded-[6px] border-2 ${checked ? 'border-primary bg-primary' : 'bg-base-100'}`}
        style={checked ? undefined : { borderColor: edge }}
      >
        {checked ? <Icon name="check" size={16} color={colors.primaryContent} /> : null}
      </View>
      <View className="flex-1">{children}</View>
    </Pressable>
  );
}
