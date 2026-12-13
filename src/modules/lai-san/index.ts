import type { ModuleDefinition } from '@/core/module-registry';

import { MODULE_ID } from './schema';
import { summarizeRecord } from './record';
import { LaiSanScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-03.
export const laiSan: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.lai-san.title',
  summary: 'modules.lai-san.summary',
  icon: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up' },
  tone: 'green',
  trades: ['ban-hang'],
  status: 'available',
  Screen: LaiSanScreen,
  summarizeRecord,
};
