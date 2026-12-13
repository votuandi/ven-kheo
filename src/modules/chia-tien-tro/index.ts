import type { ModuleDefinition } from '@/core/module-registry';

import { MODULE_ID } from './schema';
import { ChiaTienTroScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-23. Người ở ghép thường là người đi làm, nên nằm trong nghề làm ca.
export const chiaTienTro: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.chia-tien-tro.title',
  summary: 'modules.chia-tien-tro.summary',
  icon: { ios: 'person.3', android: 'groups' },
  tone: 'blue',
  trades: ['lam-ca'],
  status: 'available',
  Screen: ChiaTienTroScreen,
};
