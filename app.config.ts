import type { ConfigContext, ExpoConfig } from 'expo/config';

import tokens from './design/tokens.json';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Vén Khéo',
  slug: 'ven-kheo',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'venkheo',
  // Bản 1.0 chỉ có giao diện sáng; giao diện tối là US-32.
  userInterfaceStyle: 'light',
  ios: {
    bundleIdentifier: 'com.venkheo.app',
    icon: './assets/expo.icon',
    supportsTablet: false,
  },
  android: {
    package: 'com.venkheo.app',
    adaptiveIcon: {
      backgroundColor: tokens.color.background,
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    'expo-font',
    [
      'expo-splash-screen',
      {
        backgroundColor: tokens.color.background,
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
