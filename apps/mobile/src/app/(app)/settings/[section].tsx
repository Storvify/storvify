import { Redirect, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../../components/icons';
import { Card } from '../../../components/settings/rows';
import { SectionRows, settingsSections, type SettingsSection } from '../../../components/settings/sections';
import { TabletSettings } from '../../../components/settings/tablet-settings';
import { Header } from '../../../components/ui/header';
import { Text } from '../../../components/ui/text';
import { useI18n } from '../../../i18n/i18n';
import { useSession } from '../../../lib/session';
import { useTablet } from '../../../lib/tablet';

// Én sektion af indstillinger, som /settings/:section i apps/app på mobilbredde.
export default function SettingsSectionScreen() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const user = useSession().session!.user;
  const { section } = useLocalSearchParams<{ section: string }>();
  const tablet = useTablet();

  if (!settingsSections.includes(section as SettingsSection)) return <Redirect href="/settings" />;
  const key = section as SettingsSection;
  if (tablet) return <TabletSettings user={user} initial={key} />;

  return (
    <View className="flex-1">
      <Header title={t(`settings.${key}.title`)} backLabel={t('settings.title')} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        contentContainerClassName="gap-5 px-4 pt-2"
      >
        <Text muted>{t(`settings.${key}.description`)}</Text>
        <Card>
          <SectionRows section={key} user={user} />
        </Card>
        {key === 'devices' ? null : (
          <View accessibilityRole="text" className="flex-row items-center justify-center gap-2">
            <Icon name="check" size={18} />
            <Text variant="bodySm" muted>
              {t('settings.autosave')}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
