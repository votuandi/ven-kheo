// Dịch vụ giả cho test màn hình: sổ module, bản ghi và đo lường tách khỏi app thật.
import type { ReactNode } from 'react';

import { createLocalAnalytics } from '@/core/analytics';
import { createMemoryKeyValueStore, type FeeConfig, type FeeRefreshOutcome, type FeeState } from '@/core/fee-config';
import { bundledFeeTable } from '@/core/fee-table';
import { createModuleRegistry, type ModuleDefinition } from '@/core/module-registry';
import { createPreferenceStore } from '@/core/preferences';
import { createMemoryRecordStore, type SavedRecord } from '@/core/records';
import { ServicesProvider, type AppServices } from '@/core/services';
import { skippedTrades } from '@/core/trades';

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

export function makeServices(
  overrides: Partial<Omit<AppServices, 'modules' | 'records'>> & {
    modules?: readonly ModuleDefinition[];
    records?: readonly SavedRecord[];
    fees?: Partial<FeeState>;
  } = {},
) {
  const { modules = [], records = [], fees, ...rest } = overrides;
  const analytics = createLocalAnalytics();
  const services = {
    modules: createModuleRegistry(modules),
    trades: skippedTrades,
    records: createMemoryRecordStore(records),
    analytics,
    feeConfig: makeFeeConfig(fees).config,
    preferences: createPreferenceStore(createMemoryKeyValueStore()),
    now: () => 0,
    ...rest,
  } satisfies AppServices;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider value={services}>{children}</ServicesProvider>
  );
  return { services, analytics, wrapper };
}
