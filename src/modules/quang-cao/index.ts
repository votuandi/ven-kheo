import type { ModuleDefinition } from '@/core/module-registry';

import { MODULE_ID } from './schema';
import { QuangCaoScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-06.
export const quangCao: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.quang-cao.title',
  summary: 'modules.quang-cao.summary',
  icon: { ios: 'megaphone', android: 'campaign' },
  tone: 'blue',
  trades: ['ban-hang'],
  status: 'available',
  Screen: QuangCaoScreen,
};
