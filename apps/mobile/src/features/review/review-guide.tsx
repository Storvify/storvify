import { ScrollView, View } from 'react-native';
import { Icon, type IconName } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { markSeen, seen } from '../interview/seen';

const SEEN_KEY = 'storvify.reviewGuideSeen';

export const reviewGuideSeen = () => seen(SEEN_KEY);

const ITEMS = [
  { key: 'read', icon: 'book' },
  { key: 'change', icon: 'message' },
  { key: 'approve', icon: 'check' },
] as const satisfies readonly { key: string; icon: IconName }[];

/**
 * Forklaringen af gennemlæsningen (webbens review-guide.tsx). Den åbner af sig
 * selv første gang, og ?-knappen åbner den igen. Lukkes den, er den set.
 */
export function ReviewGuide({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet
      onClose={() => {
        markSeen(SEEN_KEY);
        onClose();
      }}
      header={
        <Text variant="h1" accessibilityRole="header">
          {t('reviewGuide.title')}
        </Text>
      }
    >
      {(close) => (
        <ScrollView contentContainerClassName="gap-5 px-6 pb-6 pt-5">
          {ITEMS.map(({ key, icon }) => (
            <View key={key} className="flex-row gap-4">
              <View className="h-11 w-11 items-center justify-center rounded-full bg-base-200">
                <Icon name={icon} size={24} />
              </View>
              <View className="flex-1 gap-1">
                <Text variant="body" className="font-sans-bold">
                  {t(`reviewGuide.${key}.title`)}
                </Text>
                <Text variant="body" muted>
                  {t(`reviewGuide.${key}.text`)}
                </Text>
              </View>
            </View>
          ))}
          <Button label={t('help.done')} onPress={close} className="mt-2" />
        </ScrollView>
      )}
    </Sheet>
  );
}
