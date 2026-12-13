import type { ModuleDefinition } from '@/core/module-registry';

import { MODULE_ID } from './schema';
import { TaiXeScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-22.
export const taiXe: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.tai-xe.title',
  summary: 'modules.tai-xe.summary',
  icon: { ios: 'car.fill', android: 'local_taxi' },
  tone: 'green',
  trades: ['lam-ca'],
  status: 'available',
  Screen: TaiXeScreen,
};
