// Những gì vỏ app cần từ phần còn lại: sổ module, lựa chọn nghề, bản ghi, đo lường, dải báo phí.
// App thật nối ở src/core/app-services.ts; test truyền bản giả qua ServicesProvider.
import { createContext, createElement, useContext, useSyncExternalStore, type ReactNode } from 'react';

import type { Analytics } from '@/core/analytics';
import type { FeeNotice } from '@/core/fee-notice';
import type { FeeTable } from '@/core/fee-table';
import type { ModuleRegistry } from '@/core/module-registry';
import type { RecordStore, SavedRecord } from '@/core/records';
import type { TradeSelection } from '@/core/trades';

export type AppServices = {
  modules: ModuleRegistry;
  /** US-01 thay bằng lựa chọn lưu trên máy. */
  trades: TradeSelection;
  records: RecordStore;
  analytics: Analytics;
  /** US-10 cấp từ bảng phí. */
  feeNotice: FeeNotice | null;
  /** Bảng phí sàn đang dùng. Bản hiện tại là bản đóng gói sẵn; US-10 thay bằng bản mới nhất hợp lệ. */
  fees: FeeTable;
  now: () => number;
};

const ServicesContext = createContext<AppServices | null>(null);

export function ServicesProvider({ value, children }: { value: AppServices; children: ReactNode }) {
  return createElement(ServicesContext.Provider, { value }, children);
}

export function useServices(): AppServices {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('Thiếu ServicesProvider ở gốc app');
  return services;
}

export function useRecentRecords(limit: number): readonly SavedRecord[] {
  const { records } = useServices();
  return useSyncExternalStore(records.subscribe, () => records.listRecent(limit));
}
