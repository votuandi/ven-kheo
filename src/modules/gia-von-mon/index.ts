import type { ModuleDefinition } from '@/core/module-registry';

import { summarizeRecord } from './record';
import { MODULE_ID } from './schema';
import { GiaVonMonScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-13.
export const giaVonMon: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.gia-von-mon.title',
  summary: 'modules.gia-von-mon.summary',
  icon: { ios: 'fork.knife', android: 'restaurant' },
  tone: 'gold',
  trades: ['quan-an'],
  status: 'available',
  Screen: GiaVonMonScreen,
  summarizeRecord,
};
