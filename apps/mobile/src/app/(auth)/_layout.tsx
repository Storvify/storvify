import { Stack } from 'expo-router';
import { useTheme } from '../../lib/theme';

// Forsiden ligger nederst i stakken, så tilbage fra login og opret konto altid ender der.
export const unstable_settings = { anchor: 'start' };

export default function AuthLayout() {
  const { colors } = useTheme();
  return (
    // Hver skærm har sin egen baggrund, så forsidens billede ikke ses igennem den
    // næste skærm, mens den glider ind.
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.base100 } }}>
      <Stack.Screen name="start" />
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgot" />
    </Stack>
  );
}
