import { View } from 'react-native';
import { Icon, type IconName } from '../../components/icons';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';

const BENEFITS = [
  { key: 'always', icon: 'infinity' },
  { key: 'audiobook', icon: 'headphones' },
  { key: 'download', icon: 'download' },
  { key: 'share', icon: 'users' },
] as const satisfies readonly { key: string; icon: IconName }[];

/**
 * Lås-op-boksen under teksten, hvor den toner ud: det, man får med hele bogen.
 * En gavebog er betalt, så den siger bare, at stemmen skal vælges.
 */
export function Unlock({ gift, price, pages }: { gift: boolean; price: string | null; pages: number }) {
  const { t } = useI18n();
  return (
    <View className="gap-5 rounded-box border border-base-300 bg-base-200 p-5">
      <View className="gap-1">
        <View className="flex-row items-center gap-2.5">
          <Icon name={gift ? 'circleCheck' : 'lock'} size={22} />
          <Text accessibilityRole="header" className="flex-1 font-sans-bold">
            {t(gift ? 'sample.giftTitle' : 'sample.unlockTitle')}
          </Text>
        </View>
        {!gift && price ? (
          <Text muted className="pl-8">
            {pages > 0 ? t('sample.unlockPages', { pages, price }) : price}
          </Text>
        ) : null}
      </View>
      {gift ? (
        <Text muted>{t('sample.giftNote')}</Text>
      ) : (
        <View className="gap-3.5">
          {BENEFITS.map(({ key, icon }) => (
            <View key={key} className="flex-row items-center gap-3">
              <View className="h-11 w-11 items-center justify-center rounded-full bg-base-100">
                <Icon name={icon} size={20} />
              </View>
              <Text className="flex-1 font-sans-medium">{t(`sample.benefit.${key}`)}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
