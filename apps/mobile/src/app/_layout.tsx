import '../../global.css';
import '../lib/intl';
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { Nunito_700Bold } from '@expo-google-fonts/nunito';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { ApiClientProvider, hasStatus, refused } from '@storvify/api-client';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { View } from 'react-native';
import { deviceLocale, I18nProvider, useI18n } from '../i18n/i18n';
import { StartupSplash } from '../components/ui/startup-splash';
import { ToastHost } from '../components/ui/toast';
import { api } from '../lib/api';
import { Sentry } from '../lib/sentry';
import { SessionProvider, useSession } from '../lib/session';
import { supabase } from '../lib/supabase';
import { saveTheme, themeVars, useSavedThemeLoaded, useTheme } from '../lib/theme';

// StartupSplash skjuler den, når den selv er på skærmen.
SplashScreen.preventAutoHideAsync();

// 401 betyder, at api'en ikke kender sessionen længere, fx fordi enheden er
// logget ud fra Indstillinger på en anden enhed. Så logges der også ud her.
function signOutWhenRejected(error: Error) {
  if (hasStatus(error, 401)) void supabase.auth.signOut({ scope: 'local' });
}

// Et nej fra api'en (refused, fx 404) prøves ikke igen, så skærmen viser det
// med det samme i stedet for at loade. Andre fejl prøves 3 gange.
const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: signOutWhenRejected }),
  mutationCache: new MutationCache({ onError: signOutWhenRejected }),
  defaultOptions: { queries: { retry: (failures, error) => !refused(error) && failures < 3 } },
});

// Navigationens standardbaggrund er grå og dækker temaet; skærmene skal vise temaets baggrund.
const navTheme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: 'transparent' } };

function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <ApiClientProvider client={api}>
        <I18nProvider>
          <SessionProvider>
            <Shell />
          </SessionProvider>
        </I18nProvider>
      </ApiClientProvider>
    </QueryClientProvider>
  );
}

// Sentry.wrap fanger fejl, der når helt op til roden.
export default Sentry.wrap(RootLayout);

function Shell() {
  const { scheme } = useTheme();
  const { session, loading, recovering } = useSession();
  const [fontsLoaded] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_700Bold, Nunito_700Bold });
  const themeLoaded = useSavedThemeLoaded();
  const ready = fontsLoaded && !loading && themeLoaded;
  const { setLocale } = useI18n();

  // Ved log ud ryddes den forrige brugers data, og sproget går tilbage til telefonens.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT') return;
      queryClient.clear();
      saveTheme(null);
      setLocale(deviceLocale());
    });
    return () => data.subscription.unsubscribe();
  }, [setLocale]);

  return (
    <View style={themeVars[scheme]} className="flex-1 bg-base-100">
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {ready ? (
        <ThemeProvider value={navTheme}>
          <ToastHost>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
              {/* Under glemt adgangskode er der en session, men brugeren bliver i (auth) til den nye adgangskode er gemt. */}
              <Stack.Protected guard={!!session && !recovering}>
                <Stack.Screen name="(app)" />
              </Stack.Protected>
              <Stack.Protected guard={!session || recovering}>
                <Stack.Screen name="(auth)" />
              </Stack.Protected>
              <Stack.Screen name="auth" />
              <Stack.Screen name="dev/komponenter" />
            </Stack>
          </ToastHost>
        </ThemeProvider>
      ) : null}
      {/* Først når det gemte tema er læst, så opstarten får de rigtige farver. */}
      {themeLoaded ? <StartupSplash ready={ready} /> : null}
    </View>
  );
}
