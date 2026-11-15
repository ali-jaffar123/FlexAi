const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const defaults = getDefaultConfig(__dirname);
module.exports = mergeConfig(defaults, {
  resolver: { assetExts: [...defaults.resolver.assetExts, 'tflite'] },
});
