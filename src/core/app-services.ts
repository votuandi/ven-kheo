// Nối dịch vụ thật cho vỏ app. Mỗi mục được thay khi story của nó xong:
// lựa chọn nghề (US-01), bản ghi SQLite (US-08), dải báo và bảng phí từ xa (US-10).
import { createLocalAnalytics } from '@/core/analytics';
import { bundledFeeTable } from '@/core/fee-table';
import { createMemoryRecordStore } from '@/core/records';
import type { AppServices } from '@/core/services';
import { skippedTrades } from '@/core/trades';
import { moduleRegistry } from '@/modules';

export const appServices: AppServices = {
  modules: moduleRegistry,
  trades: skippedTrades,
  records: createMemoryRecordStore(),
  analytics: createLocalAnalytics(),
  feeNotice: null,
  fees: bundledFeeTable,
  now: () => Date.now(),
};
