// Những gì vỏ app cần từ phần còn lại: sổ module, lựa chọn nghề, bản ghi, đo lường, bảng phí.
// App thật nối ở src/core/app-services.ts; test truyền bản giả qua ServicesProvider.
import { createContext, createElement, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';

import type { AdsProvider } from '@/core/ads';
import type { Analytics } from '@/core/analytics';
import type { DataFiles } from '@/core/data-files';
import type { DocumentExport } from '@/core/document-export';
import type { Entitlements, PackId, PaidFeature } from '@/core/entitlements';
import type { FeeConfig, FeeState } from '@/core/fee-config';
import type { ImageExport } from '@/core/image-export';
import type { ModuleRegistry } from '@/core/module-registry';
import type { Paywall } from '@/core/paywall';
import type { Notice, Notices } from '@/core/notices';
import type { PreferenceStore, PreferenceValue } from '@/core/preferences';
import type { PurchaseClient } from '@/core/purchases';
import type { Reminders } from '@/core/reminders';
import type { RecordStore, SavedRecord } from '@/core/records';
import { parseSellerProfile, SELLER_PROFILE_KEY, type SellerProfile } from '@/core/seller-profile';
import { skippedTrades, type TradeSelection, type TradeStore } from '@/core/trades';

export type AppServices = {
  modules: ModuleRegistry;
  /** Lựa chọn nghề lưu trên máy (US-01). */
  trades: TradeStore;
  records: RecordStore;
  analytics: Analytics;
  /** Bảng phí đang dùng, thay đổi gần đây và dải báo phí (US-10). */
  feeConfig: FeeConfig;
  /** Cài đặt module nhớ cho lần sau, ví dụ giá công và kho vật tư (US-07). */
  preferences: PreferenceStore;
  /** Lớp quyền duy nhất cho tính năng trả phí và giới hạn bản miễn phí (US-11). */
  entitlements: Entitlements;
  /** Thao tác bị chặn chờ màn Mua gói đóng (US-11, AC 2). */
  paywall: Paywall;
  /** Mua và khôi phục gói qua store (US-11). */
  purchases: PurchaseClient;
  /** Quảng cáo; nhà cung cấp chưa chốt (US-11). */
  ads: AdsProvider;
  /** Thông báo một câu trên màn đang mở (US-11, AC 3). */
  notices: Notices;
  /** Chụp, chia sẻ và lưu ảnh kết quả (US-09). */
  imageExport: ImageExport;
  /** Ghi tệp sao lưu hay CSV ra bảng chia sẻ, chọn tệp để khôi phục (US-12). */
  dataFiles: DataFiles;
  /** In chứng từ thành PDF, gửi, lưu tệp, chọn logo (US-15). */
  documents: DocumentExport;
  /** Nhắc lịch bằng thông báo trên máy, ví dụ chốt số điện nước hàng tháng (US-17). */
  reminders: Reminders;
  /** Phiên bản app hiện ở mục Giới thiệu (US-12, AC 10). */
  appVersion: string;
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

/** Bảng phí đang dùng; vẽ lại khi bản mới tải về ở nền (US-10, AC 2). */
export function useFeeState(): FeeState {
  const { feeConfig } = useServices();
  return useSyncExternalStore(feeConfig.subscribe, feeConfig.getState);
}

/** Mọi bản ghi đã lưu, sửa gần nhất trước (US-08). */
export function useRecords(): readonly SavedRecord[] {
  const { records } = useServices();
  return useSyncExternalStore(records.subscribe, records.list);
}

export function useRecentRecords(limit: number): readonly SavedRecord[] {
  const { records } = useServices();
  return useSyncExternalStore(records.subscribe, () => records.listRecent(limit));
}

/** Lựa chọn nghề; `null` khi chưa qua màn Chọn nghề. */
export function useTradeChoice(): TradeSelection | null {
  const { trades } = useServices();
  return useSyncExternalStore(trades.subscribe, trades.get);
}

/** Lựa chọn nghề cho Trang chủ: chưa chọn thì như bỏ qua, hiện mọi module đang có. */
export function useTradeSelection(): TradeSelection {
  return useTradeChoice() ?? skippedTrades;
}

/** Một cài đặt đã lưu; vẽ lại khi nó đổi hoặc khi nạp xong lúc mở app. */
export function usePreference(key: string): PreferenceValue | undefined {
  const { preferences } = useServices();
  return useSyncExternalStore(preferences.subscribe, () => preferences.get(key));
}

/** Hồ sơ người bán đã lưu; `null` khi chưa nhập (US-15). */
export function useSellerProfile(): SellerProfile | null {
  const value = usePreference(SELLER_PROFILE_KEY);
  return useMemo(() => parseSellerProfile(value), [value]);
}

/** Các gói đã mua; vẽ lại khi mua hoặc khôi phục xong (US-11). */
export function useOwnedPacks(): readonly PackId[] {
  const { entitlements } = useServices();
  return useSyncExternalStore(entitlements.subscribe, entitlements.owned);
}

/** Thông báo đang hiện; `null` khi không có. */
export function useNotice(): Notice | null {
  const { notices } = useServices();
  return useSyncExternalStore(notices.subscribe, notices.current);
}

/** Một tính năng trả phí đã mở chưa, theo lớp quyền. */
export function useEntitlement(feature: PaidFeature): boolean {
  const { entitlements } = useServices();
  useOwnedPacks();
  return entitlements.has(feature);
}

export type RecordQuota = {
  /** Số bản ghi đang có của module. */
  used: number;
  /** Số bản ghi tối đa; `null` là không giới hạn. */
  limit: number | null;
  full: boolean;
};

export function countModuleRecords(records: readonly SavedRecord[], moduleId: string): number {
  return records.reduce((count, record) => (record.moduleId === moduleId ? count + 1 : count), 0);
}

/** Chỗ lưu của một module theo lớp quyền (US-11): bản miễn phí 3 bản mỗi module. */
export function useRecordQuota(moduleId: string): RecordQuota {
  const { entitlements } = useServices();
  useOwnedPacks();
  const used = countModuleRecords(useRecords(), moduleId);
  const limit = entitlements.recordLimit(moduleId);
  return { used, limit, full: limit !== null && used >= limit };
}
