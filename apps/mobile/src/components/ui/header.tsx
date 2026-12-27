import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../icons';
import { Text } from './text';

// Toppen af en skærm under biblioteket: tilbage, titel og evt. en handling til
// højre. Kom brugeren direkte ind (fx fra et link), går tilbage til biblioteket.
export function Header({ title, backLabel, right }: { title: string; backLabel: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }
  return (
    <View style={{ paddingTop: insets.top }} className="flex-row items-center gap-2 px-2 pb-2 md:px-[16px] md:py-[12px]">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={backLabel}
        onPress={back}
        hitSlop={8}
        className="h-12 w-12 items-center justify-center rounded-full active:bg-base-200"
      >
        <Icon name="chevronLeft" size={24} />
      </Pressable>
      <Text variant="h3" numberOfLines={2} accessibilityRole="header" className="flex-1">
        {title}
      </Text>
      {right ? <View>{right}</View> : null}
    </View>
  );
}
