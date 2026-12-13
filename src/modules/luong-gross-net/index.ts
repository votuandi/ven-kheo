import type { ModuleDefinition } from '@/core/module-registry';

import { summarizeRecord } from './record';
import { MODULE_ID } from './schema';
import { LuongGrossNetScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-21.
export const luongGrossNet: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.luong-gross-net.title',
  summary: 'modules.luong-gross-net.summary',
  icon: { ios: 'banknote', android: 'payments' },
  tone: 'green',
  trades: ['lam-ca'],
  status: 'available',
  Screen: LuongGrossNetScreen,
  summarizeRecord,
};
