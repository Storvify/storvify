import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../components/ui/text';

/**
 * Et kapitel i en liste: nummer, titel og en linje under. Bruges på bogsiden
 * (hvert kapitel i sit eget kort, `card`), i læserens indhold og i gennemlæsningen.
 */
export function ChapterRow({
  number,
  title,
  detail,
  current,
  card = false,
  role,
  onPress,
  children,
}: {
  number: number;
  title: string;
  detail: string;
  current: boolean;
  card?: boolean;
  role: 'button' | 'link';
  onPress: () => void;
  children?: ReactNode;
}) {
  const surface = card
    ? `px-4 py-3 active:bg-base-300 ${current ? 'bg-base-300' : 'bg-base-200'}`
    : `px-3 py-2 active:bg-base-200 ${current ? 'bg-base-200' : ''}`;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={`${number}, ${title}, ${detail}`}
      accessibilityState={{ selected: current }}
      onPress={onPress}
      className={`min-h-16 flex-row items-center gap-3.5 rounded-2xl ${surface}`}
    >
      <View className={`h-10 w-10 shrink-0 items-center justify-center rounded-full ${card ? 'bg-base-100' : 'border border-base-300'}`}>
        <Text variant="bodySm" maxFontSizeMultiplier={1.2} className="font-sans-bold">{number}</Text>
      </View>
      <View className="min-w-0 flex-1 md:flex-row md:items-center md:gap-[16px]">
        <Text className={`md:flex-1 ${current ? 'font-sans-bold' : 'font-sans-medium'}`}>{title}</Text>
        <Text variant="bodySm" muted>{detail}</Text>
      </View>
      {children}
    </Pressable>
  );
}
