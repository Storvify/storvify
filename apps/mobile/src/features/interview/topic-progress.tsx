import { TOPIC_QUESTIONS, type TopicStatus } from '@storvify/shared';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Icon } from '../../components/icons';
import { useTheme } from '../../lib/theme';

// Webbens components/book/topic-progress.tsx i appen: stregerne for emnets
// spørgsmål, ringen for hvor meget der er fortalt og mærket i emnelisten.

/** Emnets tre spørgsmål som streger: besvarede fyldt, det man er på halvt tonet. */
export function TopicBar({
  answered,
  current,
  filled,
}: {
  answered: number;
  current?: number;
  filled?: readonly boolean[];
}) {
  const done = Math.min(answered, TOPIC_QUESTIONS);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="flex-row items-center gap-1">
      {Array.from({ length: TOPIC_QUESTIONS }, (_, i) => (
        <View
          key={i}
          className={`h-1.5 w-4 rounded-full ${(filled ? filled[i] : i < done) ? 'bg-primary' : i + 1 === current ? 'bg-primary/40' : 'bg-base-content/15'}`}
        />
      ))}
    </View>
  );
}

/** Hvor langt emnet er mod sit mål i minutter (topicEnoughMinutes), som en ring. */
export function TopicRing({ minutes, goal }: { minutes: number; goal: number }) {
  const { colors } = useTheme();
  const share = Math.min(1, minutes / goal);
  if (share >= 1) {
    return (
      <View className="h-7 w-7 items-center justify-center rounded-full bg-primary">
        <Icon name="check" size={16} color={colors.primaryContent} />
      </View>
    );
  }
  return <Ring size={28} stroke={2.5} share={share} track={colors.base300} />;
}

/** En ring, der fyldes med share (0-1), i bogens farve. */
export function Ring({ size, stroke, share, track }: { size: number; stroke: number; share: number; track: string }) {
  const { colors } = useTheme();
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={track} />
      {share > 0 && (
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke={colors.primary}
          strokeDasharray={`${length * Math.min(1, share)} ${length}`}
        />
      )}
    </Svg>
  );
}

/** Mærket ud for et emne i listen: flueben, når det er fortalt, en prik ved det, man er på. */
export function TopicMark({ status }: { status: TopicStatus | 'next' | 'started' }) {
  const { colors } = useTheme();
  if (status === 'done') {
    return (
      <View className="h-6 w-6 items-center justify-center rounded-full bg-primary">
        <Icon name="check" size={14} color={colors.primaryContent} />
      </View>
    );
  }
  if (status === 'active' || status === 'started' || status === 'next') {
    return (
      <View className="h-6 w-6 items-center justify-center rounded-full border-2 border-primary">
        <View className="h-2 w-2 rounded-full bg-primary" />
      </View>
    );
  }
  return <View className="h-6 w-6 rounded-full border border-base-300 bg-base-100" />;
}
