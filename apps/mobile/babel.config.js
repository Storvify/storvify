// NativeWind kræver sin egen JSX-import og Babel-preset (nativewind.dev, v4).
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
    // Erstatter ENV.X med værdien ved build og afviser hemmelige nøgler.
    plugins: [require('@varlock/expo-integration/babel-plugin')],
  };
};
