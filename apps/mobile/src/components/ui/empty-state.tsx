import { View } from 'react-native';
import { Button } from './button';
import { Text } from './text';

export function EmptyState({
  title,
  text,
  actionLabel,
  onAction,
}: {
  title: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View className="items-center gap-3 rounded-box bg-base-200 px-6 py-8">
      <Text variant="h3" className="text-center">{title}</Text>
      <Text muted className="text-center">{text}</Text>
      {actionLabel && onAction ? <Button variant="primary" label={actionLabel} onPress={onAction} className="mt-2" /> : null}
    </View>
  );
}
