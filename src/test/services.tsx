// Dịch vụ giả cho test màn hình: sổ module, bản ghi và đo lường tách khỏi app thật.
import type { ReactNode } from 'react';

import { noAdsProvider } from '@/core/ads';
import { createLocalAnalytics } from '@/core/analytics';
import { createMemoryEntitlements } from '@/core/entitlements';
import { createMemoryKeyValueStore, type FeeConfig, type FeeRefreshOutcome, type FeeState } from '@/core/fee-config';
import { bundledFeeTable } from '@/core/fee-table';
import type { DataFiles } from '@/core/data-files';
import type { DocumentExport } from '@/core/document-export';
import { completedGuidedTour, GUIDED_TOUR_KEY } from '@/core/guided-tour';
import type { ImageExport } from '@/core/image-export';
import { createModuleRegistry, type ModuleDefinition } from '@/core/module-registry';
import { createNotices } from '@/core/notices';
import { createPaywall } from '@/core/paywall';
import { createPreferenceStore } from '@/core/preferences';
import { unavailablePurchaseClient } from '@/core/purchases';
import { createMemoryReminders } from '@/core/reminders';
import { createMemoryRecordStore, type SavedRecord } from '@/core/records';
import { ServicesProvider, type AppServices } from '@/core/services';
import { createTradeStore, skippedTrades, type TradeSelection } from '@/core/trades';

/** Bảng phí đổi được bằng tay trong test, như khi bản mới tải về ở nền. */
export function makeFeeConfig(initial: Partial<FeeState> = {}) {
  let state: FeeState = { table: bundledFeeTable, checkedAt: null, changes: [], notice: null, ...initial };
  const listeners = new Set<() => void>();
  const refresh = jest.fn(async (_options?: { force?: boolean }): Promise<FeeRefreshOutcome> => 'unchanged');
  const config: FeeConfig = {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start: () => refresh(),
    refresh,
  };
  const update = (next: Partial<FeeState>) => {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
  };
  return { config, update, refresh };
}

/** Xuất ảnh giả: chụp trả một đường dẫn cố định, lưu được phép trừ khi test đổi. */
export function makeImageExport(): jest.Mocked<ImageExport> {
  return {
    capture: jest.fn<ReturnType<ImageExport['capture']>, Parameters<ImageExport['capture']>>(async () => 'file:///tmp/ket-qua.png'),
    share: jest.fn<Promise<void>, [string]>(async () => {}),
    save: jest.fn<ReturnType<ImageExport['save']>, [string]>(async () => 'saved'),
    openSettings: jest.fn<Promise<void>, []>(async () => {}),
  };
}

/** Tệp dữ liệu giả: chia sẻ ghi nhận nội dung, chọn tệp trả `picked` (mặc định hủy). */
export function makeDataFiles(picked: string | null = null): jest.Mocked<DataFiles> {
  return {
    share: jest.fn<Promise<void>, Parameters<DataFiles['share']>>(async () => {}),
    pick: jest.fn<Promise<string | null>, []>(async () => picked),
  };
}

/** Xuất PDF giả: in trả một đường dẫn cố định, lưu thành công, chọn logo trả `logo` (mặc định bỏ ngang). */
export function makeDocumentExport(logo: string | null = null): jest.Mocked<DocumentExport> {
  return {
    toPdf: jest.fn<Promise<string>, Parameters<DocumentExport['toPdf']>>(async (_html, name) => `file:///tmp/${name}`),
    share: jest.fn<Promise<void>, [string]>(async () => {}),
    save: jest.fn<ReturnType<DocumentExport['save']>, Parameters<DocumentExport['save']>>(async () => 'saved'),
    pickLogo: jest.fn<Promise<string | null>, []>(async () => logo),
  };
}

export function makeServices(
  overrides: Partial<Omit<AppServices, 'modules' | 'records' | 'trades'>> & {
    modules?: readonly ModuleDefinition[];
    /** Lựa chọn nghề đã lưu; `null` là chưa qua màn Chọn nghề. Mặc định bỏ qua. */
    trades?: TradeSelection | null;
    records?: readonly SavedRecord[];
    fees?: Partial<FeeState>;
    /** Mặc định đánh dấu đã xem Guided Tour để không che tương tác ở test các màn khác. */
    guidedTourSeen?: boolean;
  } = {},
) {
  const { modules = [], records = [], fees, trades = skippedTrades, guidedTourSeen = true, ...rest } = overrides;
  const analytics = createLocalAnalytics();
  const preferences = rest.preferences ?? createPreferenceStore(createMemoryKeyValueStore());
  if (guidedTourSeen && preferences.get(GUIDED_TOUR_KEY) === undefined) {
    preferences.set(GUIDED_TOUR_KEY, completedGuidedTour(modules.map((m) => m.id)));
  }
  const tradeStore = createTradeStore(preferences);
  if (trades) tradeStore.set(trades);
  const services = {
    modules: createModuleRegistry(modules),
    trades: tradeStore,
    records: createMemoryRecordStore(records),
    analytics,
    feeConfig: makeFeeConfig(fees).config,
    preferences,
    entitlements: createMemoryEntitlements(),
    paywall: createPaywall(),
    purchases: unavailablePurchaseClient,
    ads: noAdsProvider,
    notices: createNotices(),
    imageExport: makeImageExport(),
    dataFiles: makeDataFiles(),
    documents: makeDocumentExport(),
    reminders: createMemoryReminders(),
    appVersion: '1.0.0',
    now: () => 0,
    ...rest,
  } satisfies AppServices;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider value={services}>{children}</ServicesProvider>
  );
  return { services, analytics, wrapper };
}
