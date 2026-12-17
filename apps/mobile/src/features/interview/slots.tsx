import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../components/ui/text';
import { useTheme } from '../../lib/theme';
import { Ring } from './topic-progress';

// Bundens tre pladser i interviewet (webbens components/recording/slots.ts):
// før optagelsen svar, mikrofon og skriv, under den start forfra, pause og
// færdig. Begge bruger komponenterne her, så knapperne står samme sted.

export function Slots({ children }: { children: ReactNode }) {
  return <View className="w-full max-w-sm flex-row items-start justify-between">{children}</View>;
}

/** Midten: den store knap. accent er mikrofonen; ellers temaets egen flade. */
export function MainSlot({
  icon,
  label,
  onPress,
  accent = false,
}: {
  icon: (color: string) => ReactNode;
  label: string;
  onPress?: () => void;
  accent?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      className={`flex-[1.4] items-center gap-3 ${onPress ? '' : 'opacity-40'}`}
    >
      {({ pressed }) => (
        <>
          <View
            style={{ transform: [{ scale: pressed ? 0.95 : 1 }] }}
            className={`h-[88px] w-[88px] items-center justify-center rounded-full ${accent ? 'bg-accent' : 'border border-base-300 bg-base-100'}`}
          >
            {icon(accent ? colors.accentContent : colors.baseContent)}
          </View>
          <Text variant="body" className="text-center font-sans-medium text-[19px]">
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/**
 * En sideplads: en lille cirkel med tekst under. progress tegner en ring, der
 * fyldes (0-1). Med muted ser den slukket ud, men kan stadig trykkes, fx for at
 * vise et tip.
 */
export function SideSlot({
  icon,
  label,
  onPress,
  accessibilityLabel,
  progress,
  muted = false,
  badge,
}: {
  icon: ReactNode;
  label: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  progress?: number;
  muted?: boolean;
  badge?: number;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={!onPress}
      onPress={onPress}
      className={`mt-5 flex-1 items-center gap-1.5 ${onPress ? '' : 'opacity-60'}`}
    >
      {({ pressed }) => (
        <>
          <View
            style={{ transform: [{ scale: pressed ? 0.95 : 1 }] }}
            className="h-12 w-12 items-center justify-center rounded-full border border-base-300 bg-base-100"
          >
            {progress !== undefined && (
              <View className="absolute -inset-[5px]">
                <Ring size={58} stroke={3} share={progress} track={colors.base300} />
              </View>
            )}
            <View className={muted ? 'opacity-40' : ''}>{icon}</View>
            {badge !== undefined && (
              <View className="absolute -right-1 -top-1 h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1">
                <Text className="font-sans-bold text-[12px] leading-[16px] text-primary-content">{badge}</Text>
              </View>
            )}
          </View>
          <Text variant="bodySm" muted className={`font-sans-medium text-[13px] leading-[18px] ${muted ? 'opacity-50' : ''}`}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}
