const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/**
 * Without these, Android closes and rebuilds the window when the phone's text size, bold text
 * or display size changes. Unsaved writing is then lost, and Expo's photo and file screens
 * can't be opened until the app is started again.
 */
const HANDLED = ['fontScale', 'fontWeightAdjustment', 'density'];

module.exports = (config) =>
  withAndroidManifest(config, (manifest) => {
    const { $ } = AndroidConfig.Manifest.getMainActivityOrThrow(manifest.modResults);
    const current = ($['android:configChanges'] ?? '').split('|').filter(Boolean);
    $['android:configChanges'] = [...new Set([...current, ...HANDLED])].join('|');
    return manifest;
  });
