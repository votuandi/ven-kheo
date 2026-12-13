import type { ModuleDefinition } from '@/core/module-registry';

import { MODULE_ID } from './schema';
import { ChuTroScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-17.
export const chuTro: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.chu-tro.title',
  summary: 'modules.chu-tro.summary',
  icon: { ios: 'house', android: 'home_work' },
  tone: 'blue',
  trades: ['tho'],
  status: 'available',
  Screen: ChuTroScreen,
};
