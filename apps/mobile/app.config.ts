import 'varlock/auto-load';
import type { ExpoConfig } from 'expo/config';
import { ENV } from 'varlock/env';

// Googles iOS-SDK vender tilbage til appen på klient-id'et skrevet baglæns.
const googleIosUrlScheme = ENV.GOOGLE_IOS_CLIENT_ID.split('.').reverse().join('.');

// EAS-projektet @arzonic.io/storvify. Id'et er ikke hemmeligt.
const EAS_PROJECT_ID = '9c517688-540b-4505-a5c7-95014df52e5c';

export default (): ExpoConfig => ({
  name: 'Storvify',
  slug: 'storvify',
  owner: 'arzonic.io',
  scheme: 'storvify',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  // En OTA-opdatering rammer kun builds med samme version, så ny native kode
  // kræver et nyt build og et versionsbump.
  runtimeVersion: { policy: 'appVersion' },
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.storvify.app',
    supportsTablet: true,
    usesAppleSignIn: true,
    // Kun standardkryptering (HTTPS og AES til den gemte session), så Apple kræver
    // ingen papirer, så længe appen ikke udgives i Frankrig (docs/DEPLOYMENT.md).
    config: { usesNonExemptEncryption: false },
    // Betaling uden om App Store. Kun lande, appen udgives i.
    entitlements: { 'com.apple.developer.storekit.custom-purchase-link.allowed-regions': ['dk'] },
  },
  android: {
    package: 'com.storvify.app',
    // Android skærer ikonet til og viser kun de midterste to tredjedele, så S'et
    // er mindre i Androids udgave end i icon.png.
    adaptiveIcon: { foregroundImage: './assets/icon-android.png', backgroundColor: '#45062a' },
    // expo-image-picker beder om kameraet, men appen vælger kun billeder fra
    // galleriet. Uden kameraet er der en tilladelse mindre at forklare i Google Play.
    blockedPermissions: ['android.permission.CAMERA'],
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-apple-authentication',
    '@react-native-community/datetimepicker',
    // Uploader source maps ved EAS-build. Kræver SENTRY_AUTH_TOKEN i EAS.
    [
      '@sentry/react-native/expo',
      { organization: 'storvify', project: 'mobile', url: 'https://de.sentry.io/' },
    ],
    // Interviewet optager videre, når appen går i baggrunden eller skærmen slukkes (#36).
    // Teksten til mikrofon-tilladelsen står pr. sprog i locales/.
    ['expo-audio', { enableBackgroundRecording: true }],
    // Telefonens egen startskærm er kun baggrundsfarven (billedet er gennemsigtigt,
    // ellers viser Android app-ikonet). StartupSplash tegner logoet på samme
    // flade, så opstarten ses som én skærm og ikke et stillestående S og så et til.
    // Den er altid mørk, uanset tema: den kan ikke læse appens tema, så én farve
    // giver aldrig et skift mellem to forskellige flader.
    [
      'expo-splash-screen',
      {
        image: './assets/splash-blank.png',
        backgroundColor: '#1c0a12',
        imageWidth: 200,
      },
    ],
    ['@react-native-google-signin/google-signin', { iosUrlScheme: googleIosUrlScheme }],
    // Stripes ark til købet (docs/superpowers/plans/2026-12-22-betaling-i-mobilappen.md).
    // Apple Pay kræver merchantIdentifier og slås til for sig.
    ['@stripe/stripe-react-native', { enableGooglePay: true }],
    // Googles besked om betaling uden om Google Play (kun Android).
    'expo-iap',
    // Stripes iOS-pakke kræver dynamiske frameworks.
    ['expo-build-properties', { ios: { useFrameworks: 'dynamic' } }],
  ],
  // Systemets tekster pr. sprog, fx hvorfor appen beder om mikrofonen.
  locales: { da: './locales/da.json', en: './locales/en.json' },
  experiments: { typedRoutes: true },
  updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` },
  extra: { eas: { projectId: EAS_PROJECT_ID } },
});
