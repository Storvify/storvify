import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NowDot } from '../../components/book/motion';
import { Icon } from '../../components/icons';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { usePageGutter } from '../../lib/tablet';

/**
 * Bunden, der står fast nederst: en fejl, knappen og en note under den.
 * scrollHint er en pil lige over bunden, der viser, at man skal rulle ned;
 * teksten læses kun op (fx "Læs kapitlet til ende for at godkende").
 */
export function Footer({
  error,
  note,
  scrollHint,
  children,
}: {
  error?: ReactNode;
  note?: string;
  scrollHint?: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter(768);
  return (
    <View
      style={{ paddingBottom: Math.max(24, insets.bottom), ...gutter }}
      className="gap-3 border-t border-base-300 bg-base-100 px-4 pt-3"
    >
      {scrollHint ? <ScrollHint label={scrollHint} /> : null}
      {error}
      {children}
      {note ? (
        <Text variant="bodySm" muted className="text-center">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

// En rund pil, der står over bunden og hopper blidt nedad, til kapitlet er
// læst til ende. Med reduceret bevægelse står den stille.
function ScrollHint({ label }: { label: string }) {
  const still = useReducedMotion();
  const [y] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return;
    const bounce = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: 6, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(y, { toValue: 0, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    bounce.start();
    return () => bounce.stop();
  }, [still, y]);
  return (
    <View pointerEvents="none" className="absolute inset-x-0 -top-16 items-center">
      <Animated.View
        accessible
        accessibilityLabel={label}
        style={{ transform: [{ translateY: y }] }}
        className="h-11 w-11 items-center justify-center rounded-full border border-base-300 bg-base-200"
      >
        <Icon name="chevronDown" size={22} />
      </Animated.View>
    </View>
  );
}

/** ?-knappen i toppen, der åbner guiden til gennemlæsningen. */
export function HelpButton({ onPress }: { onPress: () => void }) {
  const { t } = useI18n();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('reviewGuide.open')}
      onPress={onPress}
      hitSlop={8}
      className="mr-2 h-10 w-10 items-center justify-center rounded-full bg-base-200 active:bg-base-300"
    >
      <Icon name="help" size={20} />
    </Pressable>
  );
}

/** Storvify arbejder på et ønske: en prik, der pulserer, og hvad der sker. */
export function Working({ label }: { label: string }) {
  return (
    <View accessibilityLiveRegion="polite" className="flex-row items-center gap-3">
      <View className="h-4 w-4 items-center justify-center">
        <NowDot size={10} />
      </View>
      <Text variant="bodySm" className="flex-1 font-sans-medium">
        {label}
      </Text>
    </View>
  );
}
