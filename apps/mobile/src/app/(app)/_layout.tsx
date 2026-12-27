import { useProfile } from '@storvify/api-client';
import { isProfileComplete } from '@storvify/shared';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { ClosedAccount } from '../../components/account/closed-account';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Loading } from '../../components/ui/loading';
import { ToastHost } from '../../components/ui/toast';
import { PlayerProvider } from '../../features/player';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/session';
import { DisplayProvider, saveTheme, themeVars, useTheme } from '../../lib/theme';

export default function AppLayout() {
  const { session } = useSession();
  const { data: profile } = useProfile(session?.user.id ?? '');
  const { setLocale } = useI18n();

  // Logget ind styrer profiles.locale sproget, som på web.
  useEffect(() => {
    if (profile) setLocale(profile.locale);
  }, [profile, setLocale]);

  // Temaet gemmes på enheden, så næste opstart kan vises i det, før profilen er hentet.
  useEffect(() => {
    if (profile) saveTheme(profile.theme);
  }, [profile]);

  // Logget ind styrer profilens visning tema, kontrast og tekststørrelse, som
  // på web. Indtil profilen er hentet, følger temaet telefonen.
  return (
    <DisplayProvider value={profile ?? null}>
      <Themed />
    </DisplayProvider>
  );
}

function Themed() {
  const { scheme, palette } = useTheme();
  return (
    <View style={themeVars[palette]} className="flex-1 bg-base-100">
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {/* Egen vært, så toasten får profilens tema og ikke telefonens. */}
      <ToastHost>
        <PlayerProvider>
          <Screens />
        </PlayerProvider>
      </ToastHost>
    </View>
  );
}

function Screens() {
  const { session } = useSession();
  const { data: profile, isPending, error, refetch, isRefetching } = useProfile(session?.user.id ?? '');
  const { t } = useI18n();
  const { colors } = useTheme();

  if (isPending) return <Loading />;
  // Uden profilen ved vi ikke, om brugeren har givet samtykke 1, så appen åbner ikke.
  if (error) {
    return (
      <View className="flex-1 justify-center gap-4 px-4">
        <Alert message={t('profile.errorServer')} />
        <Button variant="soft" label={t('profile.retry')} loading={isRefetching} onPress={() => void refetch()} />
      </View>
    );
  }

  // En lukket konto kan kun genåbnes eller logges ud.
  if (profile.closedAt) return <ClosedAccount userId={profile.id} closedAt={profile.closedAt} />;

  // Som RequireProfile på web: mangler navn, fødselsdag, vilkår eller samtykke 1,
  // er velkomsten den eneste skærm. Når den er gemt, skifter vagten til appen.
  // En skærm, der ikke står her, er ikke bag vagten, så nye skærme skal på listen.
  const complete = isProfileComplete(profile);
  return (
    // Egen baggrund, så den forrige skærm ikke ses igennem, mens den næste glider ind.
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.base100 } }}>
      <Stack.Protected guard={complete}>
        <Stack.Screen name="index" />
        <Stack.Screen name="settings/index" />
        <Stack.Screen name="settings/[section]" />
        <Stack.Screen name="books/create/index" />
        <Stack.Screen name="books/create/[step]" />
        <Stack.Screen name="books/[id]/index" />
        <Stack.Screen name="books/[id]/setup/[step]" />
        <Stack.Screen name="books/[id]/interview" />
        <Stack.Screen name="books/[id]/story" />
        <Stack.Screen name="books/[id]/memories" />
        <Stack.Screen name="books/[id]/facts" />
        <Stack.Screen name="books/[id]/topics" />
        <Stack.Screen name="books/[id]/outline" />
        <Stack.Screen name="books/[id]/answers/index" />
        <Stack.Screen name="books/[id]/answers/[topic]" />
        <Stack.Screen name="books/[id]/review/index" />
        <Stack.Screen name="books/[id]/review/[number]" />
        <Stack.Screen name="books/[id]/sample" />
        <Stack.Screen name="books/[id]/buy" />
        <Stack.Screen name="books/[id]/pay" />
        <Stack.Screen name="books/[id]/read/index" />
        <Stack.Screen name="books/[id]/read/[page]" />
      </Stack.Protected>
      <Stack.Protected guard={!complete}>
        <Stack.Screen name="welcome" />
      </Stack.Protected>
    </Stack>
  );
}
