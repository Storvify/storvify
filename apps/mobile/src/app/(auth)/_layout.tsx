import { Stack } from 'expo-router';

// Forsiden ligger nederst i stakken, så tilbage fra login og opret konto altid ender der.
export const unstable_settings = { anchor: 'start' };

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
      <Stack.Screen name="start" />
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgot" />
    </Stack>
  );
}
