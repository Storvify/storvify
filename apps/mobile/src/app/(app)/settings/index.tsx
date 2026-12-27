import { useProfile } from '@storvify/api-client';
import { visibleEmail } from '@storvify/shared';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../../components/icons';
import { Avatar } from '../../../components/settings/avatar';
import { TabletSettings } from '../../../components/settings/tablet-settings';
import { Button } from '../../../components/ui/button';
import { Header } from '../../../components/ui/header';
import { Text } from '../../../components/ui/text';
import { useI18n } from '../../../i18n/i18n';
import { useSession } from '../../../lib/session';
import { signOut } from '../../../lib/session';
import { useTablet } from '../../../lib/tablet';

// Oversigten over indstillinger, som /settings i apps/app på mobilbredde:
// konto øverst, så enheder, så appens egne valg og til sidst Log ud.
export default function Settings() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const user = useSession().session!.user;
  const profile = useProfile(user.id).data;
  const textSize = profile?.textSize ?? 'normal';
  const theme = profile?.theme ?? 'light';
  if (useTablet()) return <TabletSettings user={user} />;

  return (
    <View className="flex-1">
      <Header title={t('settings.title')} backLabel={t('flow.back')} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }} contentContainerClassName="gap-6 px-4 pt-2">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/settings/account')}
          className="flex-row items-center gap-3.5 rounded-[20px] bg-base-200 p-4 active:opacity-80"
        >
          <Avatar name={profile?.name ?? null} url={profile?.avatarUrl ?? null} size={56} />
          <View className="min-w-0 flex-1">
            <Text className="font-sans-bold" numberOfLines={1}>
              {profile?.name ?? visibleEmail(user.email) ?? t('account.guest')}
            </Text>
            <Text variant="bodySm" muted>
              {t('settings.account.summary')}
            </Text>
          </View>
          <Icon name="chevronRight" />
        </Pressable>

        <View className="rounded-[20px] border border-base-300 px-4">
          <LinkRow icon="devices" title={t('settings.devices.title')} summary={t('settings.devices.summary')} href="/settings/devices" />
        </View>

        <View className="gap-1.5">
          <Text variant="label" muted className="px-1">
            {t('settings.app')}
          </Text>
          <View className="rounded-[20px] border border-base-300 px-4">
            <LinkRow icon="type" title={t('settings.display.title')} summary={t(`settings.display.summary.${textSize}`)} href="/settings/display" />
            <LinkRow icon="theme" title={t('settings.theme.title')} summary={t(`settings.theme.summary.${theme}`)} href="/settings/theme" border />
            <LinkRow
              icon="shield"
              title={t('settings.privacy.title')}
              summary={t(profile?.analyticsConsent ? 'settings.privacy.summaryOn' : 'settings.privacy.summaryOff')}
              href="/settings/privacy"
              border
            />
          </View>
        </View>

        <Button variant="soft" icon="logOut" label={t('logout')} onPress={() => void signOut()} />
      </ScrollView>
    </View>
  );
}

function LinkRow({ icon, title, summary, href, border = false }: { icon: IconName; title: string; summary: ReactNode; href: Href; border?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(href)}
      className={`min-h-[72px] flex-row items-center gap-3.5 py-3 active:opacity-80 ${border ? 'border-t border-base-300' : ''}`}
    >
      <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-base-200">
        <Icon name={icon} size={20} />
      </View>
      <View className="flex-1">
        <Text className="font-sans-bold">{title}</Text>
        <Text variant="bodySm" muted>
          {summary}
        </Text>
      </View>
      <Icon name="chevronRight" />
    </Pressable>
  );
}
