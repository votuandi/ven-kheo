// Nối dịch vụ thật cho vỏ app.
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { noAdsProvider } from '@/core/ads';
import { ANALYTICS_CONSENT_KEY, analyticsAllowed, createLocalAnalytics, withConsent } from '@/core/analytics';
import { nativeDataFiles } from '@/core/data-files';
import { nativeDocumentExport } from '@/core/document-export';
import { bundledPurchaseConfig, createEntitlements, devUnlockAll } from '@/core/entitlements';
import { createFeeConfig, createHttpFeeFetcher } from '@/core/fee-config';
import { bundledFeeTable } from '@/core/fee-table';
import { nativeImageExport } from '@/core/image-export';
import { createPreferenceStore } from '@/core/preferences';
import { createNotices } from '@/core/notices';
import { unavailablePurchaseClient, type PurchaseClient } from '@/core/purchases';
import { createRevenueCatClient } from '@/core/revenuecat';
import { createPaywall } from '@/core/paywall';
import { nativeReminders } from '@/core/reminders';
import { createRecordStore } from '@/core/records';
import type { AppServices } from '@/core/services';
import { createSqliteKeyValueStore, createSqliteRecordPersistence } from '@/core/storage';
import { createTradeStore } from '@/core/trades';
import { moduleRegistry } from '@/modules';

const now = () => Date.now();
// Cài đặt nhớ cho lần sau (US-07) và lựa chọn nghề (US-01); nạp khi mở app ở src/app/_layout.tsx.
const preferences = createPreferenceStore(createSqliteKeyValueStore());
// Công tắc "Gửi số liệu sử dụng ẩn danh" trong Cài đặt chặn mọi sự kiện ngay khi tắt (US-12, AC 9).
const analytics = withConsent(createLocalAnalytics(), () => analyticsAllowed(preferences.get(ANALYTICS_CONSENT_KEY)));

/**
 * Cửa hàng mua gói (US-11). Khóa SDK công khai của RevenueCat đặt lúc build qua biến môi trường, không nằm trong
 * git. Thiếu khóa, hoặc iOS chưa bật In-App Purchase (app.config.ts, `iosInAppPurchase`), thì mua và khôi phục
 * báo chưa kết nối được cửa hàng.
 */
function createPurchaseClient(): PurchaseClient {
  const iosIap = Constants.expoConfig?.extra?.iosInAppPurchase === true;
  const apiKey = Platform.select({
    ios: iosIap ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : undefined,
    android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
  });
  return apiKey ? createRevenueCatClient({ apiKey, config: bundledPurchaseConfig }) : unavailablePurchaseClient;
}

export const appServices: AppServices = {
  modules: moduleRegistry,
  trades: createTradeStore(preferences),
  // Bản ghi đã lưu trên máy (US-08); nạp khi mở app ở src/app/_layout.tsx.
  records: createRecordStore({ persistence: createSqliteRecordPersistence(), now }),
  analytics,
  feeConfig: createFeeConfig({
    bundled: bundledFeeTable,
    storage: createSqliteKeyValueStore(),
    fetcher: createHttpFeeFetcher(),
    // Hosting tệp cấu hình chưa chốt: URL đặt lúc build qua biến môi trường; để trống thì chỉ dùng bản đóng gói.
    url: process.env.EXPO_PUBLIC_FEE_CONFIG_URL ?? '',
    now,
    analytics,
  }),
  preferences,
  // Gói đã mua lưu đệm trong cài đặt trên máy (US-11, AC 5); đối chiếu với store khi mở app ở src/app/_layout.tsx.
  // Bản phát triển mở khóa mọi tính năng trả phí để kiểm thử; bản release luôn theo gói đã mua.
  entitlements: createEntitlements({
    cache: preferences,
    unlockAll: devUnlockAll(__DEV__, process.env.EXPO_PUBLIC_VENKHEO_UNLOCK_ALL),
  }),
  paywall: createPaywall(),
  purchases: createPurchaseClient(),
  // Nhà cung cấp quảng cáo chưa chốt: không banner, không quảng cáo có thưởng.
  ads: noAdsProvider,
  notices: createNotices(),
  imageExport: nativeImageExport,
  dataFiles: nativeDataFiles,
  documents: nativeDocumentExport,
  reminders: nativeReminders,
  appVersion: Constants.expoConfig?.version ?? '',
  now,
};
