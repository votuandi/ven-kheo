// Nối dịch vụ thật cho vỏ app. Mỗi mục được thay khi story của nó xong:
// lựa chọn nghề (US-01), bản ghi SQLite (US-08).
import { createLocalAnalytics } from '@/core/analytics';
import { createFeeConfig, createHttpFeeFetcher } from '@/core/fee-config';
import { bundledFeeTable } from '@/core/fee-table';
import { createMemoryRecordStore } from '@/core/records';
import type { AppServices } from '@/core/services';
import { createSqliteKeyValueStore } from '@/core/storage';
import { skippedTrades } from '@/core/trades';
import { moduleRegistry } from '@/modules';

const analytics = createLocalAnalytics();
const now = () => Date.now();

export const appServices: AppServices = {
  modules: moduleRegistry,
  trades: skippedTrades,
  records: createMemoryRecordStore(),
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
  now,
};
