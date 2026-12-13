import type { ModuleDefinition } from '@/core/module-registry';

import { summarizeRecord } from './record';
import { MODULE_ID } from './schema';
import { GiaCongScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-18.
export const giaCong: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.gia-cong.title',
  summary: 'modules.gia-cong.summary',
  icon: { ios: 'briefcase.fill', android: 'work' },
  tone: 'green',
  trades: ['tho'],
  status: 'available',
  Screen: GiaCongScreen,
  summarizeRecord,
};
