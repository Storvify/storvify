import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { Icon } from '../icons';
import { Button } from '../ui/button';
import { Text } from '../ui/text';

// Forklaringen af "Overblik" (StoryGuide i apps/app): bogens kort, bogens
// rejse og "Se og ret dine svar". Et ark fra bunden, som ?-knappen åbner.
// Krydset, "Forstået", et tryk udenfor og tilbage-knappen lukker det.
export function StoryGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const items: { key: string; icon: ReactNode; title: string; text: string }[] = [
    {
      key: 'book',
      // Den lille bjælke, der står for bogens fremskridt (HelpBookIcon på web).
      icon: (
        <View className="h-6 w-9 justify-center rounded-md bg-primary px-1.5">
          <View className="h-1 w-full rounded-full bg-primary-content/30">
            <View className="h-full w-1/3 rounded-full bg-primary-content" />
          </View>
        </View>
      ),
      title: t('storyGuide.book.title'),
      text: t('storyGuide.book.text'),
    },
    {
      key: 'journey',
      icon: (
        <View className="h-7 w-7 items-center justify-center rounded-full bg-primary">
          <Icon name="check" size={16} color={colors.primaryContent} />
        </View>
      ),
      title: t('storyGuide.journey.title'),
      text: t('storyGuide.journey.text'),
    },
    {
      key: 'answers',
      icon: <Icon name="pencil" size={24} />,
      title: t('storyGuide.answers.title'),
      text: t('storyGuide.answers.text'),
    },
  ];

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 md:items-center md:justify-center">
        <Pressable accessibilityLabel={t('guide.close')} onPress={onClose} className="flex-1 bg-overlay md:absolute md:inset-0" />
        <View
          accessibilityViewIsModal
          style={{ paddingBottom: Math.max(24, insets.bottom) }}
          className="max-h-[90%] rounded-t-box bg-base-100 px-6 pt-6 md:w-[576px] md:rounded-box"
        >
          <View className="flex-row items-start justify-between gap-3">
            <Text variant="h1" accessibilityRole="header" className="flex-1 text-[26px] leading-[32px]">
              {t('storyGuide.title')}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('guide.close')}
              onPress={onClose}
              hitSlop={8}
              className="-mr-2 -mt-1 h-12 w-12 items-center justify-center rounded-full active:bg-base-200"
            >
              <Icon name="close" size={20} />
            </Pressable>
          </View>
          <ScrollView className="mt-5" contentContainerClassName="gap-5">
            {items.map((item) => (
              <View key={item.key} className="flex-row gap-4">
                <View className="w-14 items-center pt-0.5">{item.icon}</View>
                <View className="flex-1">
                  <Text variant="body" className="font-sans-bold">{item.title}</Text>
                  <Text variant="body" muted className="mt-0.5">{item.text}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
          <Button label={t('help.done')} onPress={onClose} className="mt-7" />
        </View>
      </View>
    </Modal>
  );
}
