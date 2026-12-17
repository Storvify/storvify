import { View } from 'react-native';
import { Text } from './text';

// Hvor fuld bogen er: bjælken med mærket ved "nok til en bog", som BookProgress
// i apps/app. mark er en andel (BOOK_ENOUGH_SHARE); teksterne kommer ind som props.
export function ProgressBar({
  percent,
  mark,
  markLabel,
  accessibilityLabel,
}: {
  percent: number;
  mark?: number;
  markLabel?: string;
  accessibilityLabel: string;
}) {
  return (
    <View className={mark === undefined ? '' : 'pb-7'}>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        className="h-2 w-full overflow-hidden rounded-full bg-base-300"
      >
        <View className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </View>
      {mark === undefined ? null : (
        <View
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={{ left: `${mark * 100}%`, transform: [{ translateX: '-50%' }] }}
          className="absolute -top-1 items-center"
        >
          <View className="h-4 w-[3px] rounded-full bg-primary" />
          {markLabel ? <Text variant="label" muted className="mt-1 normal-case tracking-normal">{markLabel}</Text> : null}
        </View>
      )}
    </View>
  );
}
