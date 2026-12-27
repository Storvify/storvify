import type { ReactNode } from 'react';
import { Pressable, Text } from 'react-native';

// Apple og Google skal fylde det samme: samme højde, rundede hjørner og
// ikonstørrelse. Apples egen knap sætter målene, så Google-knappen og Android-
// versionen af Apple-knappen bygges her med de samme tal og systemskrift.
export const PROVIDER_BUTTON_HEIGHT = 56;
export const PROVIDER_BUTTON_RADIUS = 32;
export const PROVIDER_ICON_SIZE = 22;

export function ProviderButton({
  icon,
  label,
  background,
  color,
  onPress,
}: {
  icon: ReactNode;
  label: string;
  background: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="active:opacity-80"
      style={{
        height: PROVIDER_BUTTON_HEIGHT,
        borderRadius: PROVIDER_BUTTON_RADIUS,
        backgroundColor: background,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
      }}
    >
      {icon}
      <Text allowFontScaling={false} style={{ color, fontSize: 21, fontWeight: '600' }}>
        {label}
      </Text>
    </Pressable>
  );
}
