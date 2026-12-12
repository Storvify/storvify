import { Pressable, View } from 'react-native';
import { Icon } from '../icons';
import { Text } from './text';

// Kortet i biblioteket: titel og teksten fra bookCardSubtitle (@storvify/shared).
// Fladt, ingen skygge. En liste af tekster står på hver sin linje, som på mobil i apps/app.
export function BookCard({
  title,
  subtitle,
  onPress,
}: {
  title: string;
  subtitle: string | string[];
  onPress?: () => void;
}) {
  const lines = Array.isArray(subtitle) ? subtitle : [subtitle];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center gap-4 rounded-box border border-base-300 bg-base-200 p-5 active:opacity-80"
    >
      <View className="flex-1 gap-1">
        <Text variant="h3" numberOfLines={2}>{title}</Text>
        {lines.map((line) => (
          <Text key={line} variant="bodySm" muted>{line}</Text>
        ))}
      </View>
      <Icon name="chevronRight" size={20} />
    </Pressable>
  );
}
