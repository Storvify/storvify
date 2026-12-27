import type { User } from '@supabase/supabase-js';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n/i18n';
import { signOut } from '../../lib/session';
import { usePageGutter } from '../../lib/tablet';
import { Icon } from '../icons';
import { Button } from '../ui/button';
import { Header } from '../ui/header';
import { Text } from '../ui/text';
import { SectionRows, sectionIcons, settingsSections, type SettingsSection } from './sections';

/** Indstillingerne på en tablet: sektionerne som piller og den valgte i et kort under, som på web. */
export function TabletSettings({ user, initial = 'account' }: { user: User; initial?: SettingsSection }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter();
  const [section, setSection] = useState(initial);
  return (
    <View className="flex-1">
      <Header title="" backLabel={t('flow.back')} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32, ...gutter }}
        contentContainerClassName="gap-[24px]"
      >
        <View className="gap-[8px]">
          <Text variant="h1" accessibilityRole="header" className="text-[40px] leading-[48px]">
            {t('settings.title')}
          </Text>
          <Text muted>{t('settings.intro')}</Text>
        </View>
        <View accessibilityRole="tablist" className="flex-row flex-wrap gap-[4px]">
          {settingsSections.map((key) => {
            const on = key === section;
            return (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => setSection(key)}
                className={`min-h-[48px] flex-row items-center gap-[10px] rounded-field px-[16px] active:bg-base-200 ${on ? 'bg-base-200' : ''}`}
              >
                <Icon name={sectionIcons[key]} size={20} />
                <Text className={`text-[16px] leading-[24px] ${on ? 'font-sans-bold' : 'font-sans-medium'}`}>
                  {t(`settings.${key}.title`)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View className="rounded-box border border-base-300 px-[32px] pb-[8px]">
          <View className="gap-[4px] border-b border-base-300 pb-[20px] pt-[28px]">
            <Text variant="h3" accessibilityRole="header" className="font-sans-bold">
              {t(`settings.${section}.title`)}
            </Text>
            <Text muted className="text-[16px] leading-[24px]">
              {t(`settings.${section}.description`)}
            </Text>
          </View>
          <SectionRows section={section} user={user} />
        </View>
        <Button variant="soft" icon="logOut" label={t('logout')} onPress={() => void signOut()} className="self-start" />
      </ScrollView>
    </View>
  );
}
