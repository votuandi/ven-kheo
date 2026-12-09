import type { ModuleDefinition } from '@/core/module-registry';

import { summarizeRecord } from './record';
import { MODULE_ID } from './schema';
import { GiaHandmadeScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-07.
export const giaHandmade: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.gia-handmade.title',
  summary: 'modules.gia-handmade.summary',
  icon: { ios: 'scissors', android: 'content_cut' },
  trades: ['ban-hang', 'handmade'],
  status: 'available',
  Screen: GiaHandmadeScreen,
  summarizeRecord,
};
