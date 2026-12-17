const { getSentryExpoConfig } = require('@sentry/react-native/metro');
const { withVarlockMetroConfig } = require('@varlock/expo-integration/metro-config');
const { withNativeWind } = require('nativewind/metro');

// Expo finder selv pnpm-workspacet, så watchFolders sættes ikke.
// Sentrys udgave af Expos standardconfig giver bundlen debug-id'er, så
// stacktraces fra release-builds kan læses i Sentry.
const config = withVarlockMetroConfig(getSentryExpoConfig(__dirname));

// Mobilen låser React til den version, React Native kræver, og web er på en
// nyere. Derfor installerer pnpm react-query to gange, og api-client ville få
// sin egen udgave uden appens QueryClient. Alle importer bruger mobilens.
const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  const from = name === '@tanstack/react-query' ? { ...context, originModulePath: __filename } : context;
  return (resolve ?? context.resolveRequest)(from, name, platform);
};

module.exports = withNativeWind(config, { input: './global.css' });
