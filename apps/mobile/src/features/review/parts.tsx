import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NowDot } from '../../components/book/motion';
import { Icon } from '../../components/icons';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';

/** Bunden, der står fast nederst: en fejl, knappen og en note under den. */
export function Footer({ error, note, children }: { error?: ReactNode; note?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{ paddingBottom: Math.max(24, insets.bottom) }}
      className="gap-3 border-t border-base-300 bg-base-100 px-4 pt-3"
    >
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
