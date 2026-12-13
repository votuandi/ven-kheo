import type { ModuleDefinition } from '@/core/module-registry';

import { summarizeRecord } from './record';
import { MODULE_ID } from './schema';
import { NhapHangScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-14.
export const nhapHang: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.nhap-hang.title',
  summary: 'modules.nhap-hang.summary',
  icon: { ios: 'shippingbox', android: 'inventory_2' },
  tone: 'gold',
  trades: ['ban-hang'],
  status: 'available',
  Screen: NhapHangScreen,
  summarizeRecord,
};
