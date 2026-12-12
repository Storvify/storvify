import { useProfile } from '@storvify/api-client';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/session';

export default function AppLayout() {
  const { session } = useSession();
  const { data: profile } = useProfile(session?.user.id ?? '');
  const { setLocale } = useI18n();

  // Logget ind styrer profiles.locale sproget, som på web.
  useEffect(() => {
    if (profile) setLocale(profile.locale);
  }, [profile, setLocale]);

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }} />;
}
