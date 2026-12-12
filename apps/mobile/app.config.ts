import type { ExpoConfig } from 'expo/config';

export default (): ExpoConfig => ({
  name: 'Storvify',
  slug: 'storvify',
  scheme: 'storvify',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.storvify.app',
    supportsTablet: true,
    usesAppleSignIn: true,
  },
  android: {
    package: 'com.storvify.app',
    adaptiveIcon: { foregroundImage: './assets/icon.png', backgroundColor: '#45062a' },
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-apple-authentication',
    [
      'expo-splash-screen',
      {
        image: './assets/splash.png',
        backgroundColor: '#fcf6ea',
        imageWidth: 200,
        dark: { backgroundColor: '#1c0a12' },
      },
    ],
  ],
  experiments: { typedRoutes: true },
  // owner og extra.eas.projectId sættes fra `eas init` (manuelt punkt 1).
});
