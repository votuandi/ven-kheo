// Nối dịch vụ thật cho vỏ app.
import { createLocalAnalytics } from '@/core/analytics';
import { createEntitlements } from '@/core/entitlements';
import { createFeeConfig, createHttpFeeFetcher } from '@/core/fee-config';
import { bundledFeeTable } from '@/core/fee-table';
import { nativeImageExport } from '@/core/image-export';
import { createPreferenceStore } from '@/core/preferences';
import { unavailablePurchaseClient } from '@/core/purchases';
import { createPaywall } from '@/core/paywall';
import { createRecordStore } from '@/core/records';
import type { AppServices } from '@/core/services';
import { createSqliteKeyValueStore, createSqliteRecordPersistence } from '@/core/storage';
import { createTradeStore } from '@/core/trades';
import { moduleRegistry } from '@/modules';

const analytics = createLocalAnalytics();
const now = () => Date.now();
// Cài đặt nhớ cho lần sau (US-07) và lựa chọn nghề (US-01); nạp khi mở app ở src/app/_layout.tsx.
const preferences = createPreferenceStore(createSqliteKeyValueStore());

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
  // Gói đã mua lưu đệm trong cài đặt trên máy (US-11, AC 5). Mua và khôi phục qua store là US-11 phần 2.
  entitlements: createEntitlements({ cache: preferences }),
  paywall: createPaywall(),
  // Chưa nối store (US-11 phần 2): mua và khôi phục báo chưa kết nối được cửa hàng.
  purchases: unavailablePurchaseClient,
  imageExport: nativeImageExport,
  now,
};
