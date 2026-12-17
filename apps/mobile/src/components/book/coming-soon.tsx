import { usePathname } from 'expo-router';
import { Linking, View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { appUrl } from '../../lib/api';
import { EmptyState } from '../ui/empty-state';
import { Header } from '../ui/header';

// Pladsholder for en skærm, der ikke er bygget i appen endnu. Stien er den
// samme som i webappen, så knappen åbner samme sted på my.storvify.com.
export function ComingSoon({ title }: { title: string }) {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <View className="flex-1">
      <Header title={title} backLabel={t('flow.back')} />
      <View className="px-4 pt-4">
        <EmptyState
          title={t('mobile.comingSoon.title')}
          text={t('mobile.comingSoon.text')}
          actionLabel={t('mobile.comingSoon.action')}
          onAction={() => Linking.openURL(`${appUrl}${pathname}`)}
        />
      </View>
    </View>
  );
}
