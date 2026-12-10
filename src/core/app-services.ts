// Nối dịch vụ thật cho vỏ app. Mỗi mục được thay khi story của nó xong:
// lựa chọn nghề (US-01).
import { createLocalAnalytics } from '@/core/analytics';
import { freeEntitlements } from '@/core/entitlements';
import { createFeeConfig, createHttpFeeFetcher } from '@/core/fee-config';
import { bundledFeeTable } from '@/core/fee-table';
import { nativeImageExport } from '@/core/image-export';
import { createPreferenceStore } from '@/core/preferences';
import { createRecordStore } from '@/core/records';
import type { AppServices } from '@/core/services';
import { createSqliteKeyValueStore, createSqliteRecordPersistence } from '@/core/storage';
import { skippedTrades } from '@/core/trades';
import { moduleRegistry } from '@/modules';

const analytics = createLocalAnalytics();
const now = () => Date.now();

export const appServices: AppServices = {
  modules: moduleRegistry,
  trades: skippedTrades,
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
  // Cài đặt nhớ cho lần sau (US-07); nạp khi mở app ở src/app/_layout.tsx.
  preferences: createPreferenceStore(createSqliteKeyValueStore()),
  // Chưa có mua gói (US-11): chạy như bản miễn phí.
  entitlements: freeEntitlements,
  imageExport: nativeImageExport,
  now,
};
