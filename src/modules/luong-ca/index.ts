import type { ModuleDefinition } from '@/core/module-registry';

import { MODULE_ID } from './schema';
import { LuongCaScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-20.
export const luongCa: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.luong-ca.title',
  summary: 'modules.luong-ca.summary',
  icon: { ios: 'calendar.badge.clock', android: 'calendar_month' },
  tone: 'blue',
  trades: ['lam-ca'],
  status: 'available',
  Screen: LuongCaScreen,
};
