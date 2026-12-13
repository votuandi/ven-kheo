import type { ModuleDefinition } from '@/core/module-registry';

import { summarizeRecord } from './record';
import { MODULE_ID } from './schema';
import { LaiVayScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-24. Chưa có nghề "gia đình" nên tạm đặt vào nghề làm ca (người đi làm
// vay trả góp).
export const laiVay: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.lai-vay.title',
  summary: 'modules.lai-vay.summary',
  icon: { ios: 'percent', android: 'percent' },
  tone: 'gold',
  trades: ['lam-ca'],
  status: 'available',
  Screen: LaiVayScreen,
  summarizeRecord,
};
