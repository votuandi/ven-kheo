import type { ModuleDefinition } from '@/core/module-registry';

import { MODULE_ID } from './schema';
import { HeoDatScreen } from './screen';

// Đăng ký vào sổ module (US-02): Ghi nhớ tiền để dành (Heo đất).
export const heoDat: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.heo-dat.title',
  summary: 'modules.heo-dat.summary',
  icon: { ios: 'banknote', android: 'savings' },
  tone: 'gold',
  trades: ['lam-ca'],
  status: 'available',
  Screen: HeoDatScreen,
};
