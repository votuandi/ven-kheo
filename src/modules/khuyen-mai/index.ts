import type { ModuleDefinition } from '@/core/module-registry';

import { MODULE_ID } from './schema';
import { KhuyenMaiScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-05.
export const khuyenMai: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.khuyen-mai.title',
  summary: 'modules.khuyen-mai.summary',
  icon: { ios: 'tag', android: 'sell' },
  tone: 'gold',
  trades: ['ban-hang'],
  status: 'available',
  Screen: KhuyenMaiScreen,
};
