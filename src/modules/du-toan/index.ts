import type { ModuleDefinition } from '@/core/module-registry';

import { summarizeRecord } from './record';
import { MODULE_ID } from './schema';
import { DuToanScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-19.
export const duToan: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.du-toan.title',
  summary: 'modules.du-toan.summary',
  icon: { ios: 'wrench.and.screwdriver.fill', android: 'handyman' },
  tone: 'blue',
  trades: ['tho'],
  status: 'available',
  Screen: DuToanScreen,
  summarizeRecord,
};
