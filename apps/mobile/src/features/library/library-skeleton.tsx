import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useI18n } from '../../i18n/i18n';

const pulse = { from: { opacity: 1 }, to: { opacity: 0.5 } };

/** Forsidens form, mens bøgerne hentes, så siden ikke hopper, når de kommer. */
export function LibrarySkeleton({ tile }: { tile: number }) {
  const { t } = useI18n();
  const still = useReducedMotion();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t('library.loading')}>
      <Animated.View
        style={
          still
            ? undefined
            : {
                animationName: pulse,
                animationDuration: '1s',
                animationTimingFunction: 'ease-in-out',
                animationIterationCount: 'infinite',
                animationDirection: 'alternate',
              }
        }
      >
        <View className="gap-8">
          <View className="gap-2.5">
            <View className="h-8 w-48 rounded-input bg-base-200" />
            <View className="h-4 w-56 rounded-input bg-base-200" />
          </View>
          <View className="h-[256px] rounded-box bg-base-200" />
          <View className="gap-4">
            <View className="h-7 w-32 rounded-input bg-base-200" />
            <View className="flex-row gap-3">
              <View style={{ width: tile }} className="h-[224px] rounded-[20px] bg-base-200" />
              <View style={{ width: tile }} className="h-[224px] rounded-[20px] bg-base-200" />
            </View>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}
