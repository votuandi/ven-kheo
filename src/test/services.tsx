// Dịch vụ giả cho test màn hình: sổ module, bản ghi và đo lường tách khỏi app thật.
import type { ReactNode } from 'react';

import { createLocalAnalytics } from '@/core/analytics';
import { bundledFeeTable } from '@/core/fee-table';
import { createModuleRegistry, type ModuleDefinition } from '@/core/module-registry';
import { createMemoryRecordStore, type SavedRecord } from '@/core/records';
import { ServicesProvider, type AppServices } from '@/core/services';
import { skippedTrades } from '@/core/trades';

export function makeServices(
  overrides: Partial<Omit<AppServices, 'modules' | 'records'>> & {
    modules?: readonly ModuleDefinition[];
    records?: readonly SavedRecord[];
  } = {},
) {
  const { modules = [], records = [], ...rest } = overrides;
  const analytics = createLocalAnalytics();
  const services = {
    modules: createModuleRegistry(modules),
    trades: skippedTrades,
    records: createMemoryRecordStore(records),
    analytics,
    feeNotice: null,
    fees: bundledFeeTable,
    now: () => 0,
    ...rest,
  } satisfies AppServices;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider value={services}>{children}</ServicesProvider>
  );
  return { services, analytics, wrapper };
}
