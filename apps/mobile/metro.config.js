const { getDefaultConfig } = require('expo/metro-config');
const { withVarlockMetroConfig } = require('@varlock/expo-integration/metro-config');
const { withNativeWind } = require('nativewind/metro');

// Expo finder selv pnpm-workspacet, så watchFolders sættes ikke.
const config = withVarlockMetroConfig(getDefaultConfig(__dirname));

module.exports = withNativeWind(config, { input: './global.css' });
