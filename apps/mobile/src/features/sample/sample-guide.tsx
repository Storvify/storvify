import { View } from 'react-native';
import { Icon, type IconName } from '../../components/icons';
import { useI18n } from '../../i18n/i18n';
import { HelpSheet } from '../answers/help-sheet';

const ITEMS = [
  { key: 'listen', icon: 'headphones' },
  { key: 'voice', icon: 'mic' },
  { key: 'buy', icon: 'card' },
  { key: 'after', icon: 'book' },
] as const satisfies readonly { key: string; icon: IconName }[];

/**
 * Forklaringen af smagsprøven. ?-knappen i toppen åbner den; den åbner ikke af
 * sig selv, så man møder sin egen tekst først.
 */
export function SampleGuide({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  return (
    <HelpSheet
      title={t('sampleGuide.title')}
      onClose={onClose}
      items={ITEMS.map(({ key, icon }) => ({
        key,
        icon: (
          <View className="h-11 w-11 items-center justify-center rounded-full bg-base-200">
            <Icon name={icon} size={20} />
          </View>
        ),
        title: t(`sampleGuide.${key}.title`),
        text: t(`sampleGuide.${key}.text`),
      }))}
    />
  );
}
