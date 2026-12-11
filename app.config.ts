import type { ConfigContext, ExpoConfig } from 'expo/config';

import tokens from './design/tokens.json';

// In-App Purchase (US-11). Apple ID miễn phí không dùng được In-App Purchase: để tắt khi build bằng tài khoản
// miễn phí, bật `VENKHEO_IOS_IAP=1` khi build bằng tài khoản Apple Developer trả phí có App ID tường minh.
// Apple không có khóa entitlement riêng cho In-App Purchase; biến này quyết định app có nối StoreKit qua RevenueCat
// không (src/core/app-services.ts). Android dùng Google Play Billing, không cần cờ.
const iosInAppPurchase = process.env.VENKHEO_IOS_IAP === '1';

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
    // Lưu ảnh kết quả chỉ cần quyền ghi (US-09); không đọc thư viện ảnh của người dùng.
    blockedPermissions: [
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_MEDIA_VIDEO',
      'android.permission.READ_MEDIA_AUDIO',
      'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
    ],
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
    [
      'expo-media-library',
      {
        photosPermission: 'Vén Khéo cần quyền thư viện ảnh để lưu ảnh kết quả.',
        savePhotosPermission: 'Vén Khéo lưu ảnh kết quả vào thư viện ảnh của bạn.',
        granularPermissions: [],
      },
    ],
    // Chọn ảnh logo cho chứng từ PDF (US-15) bằng bộ chọn ảnh của hệ thống; không dùng máy ảnh hay micro.
    [
      'expo-image-picker',
      {
        photosPermission: 'Vén Khéo cần quyền thư viện ảnh để bạn chọn logo in trên phiếu.',
        cameraPermission: false,
        microphonePermission: false,
      },
    ],
    // Nhắc chốt số của Chủ trọ (US-17): thông báo trên máy, không dùng push. Quyền và bộ nhận khởi động lại máy
    // có sẵn trong manifest của thư viện; plugin chỉ đặt biểu tượng đơn sắc cho thanh thông báo Android.
    [
      'expo-notifications',
      {
        icon: './assets/images/android-icon-monochrome.png',
        color: tokens.color.primary,
      },
    ],
  ],
  extra: {
    ...config.extra,
    iosInAppPurchase,
  },
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
