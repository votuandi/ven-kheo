import type { ModuleDefinition } from '@/core/module-registry';

import { MODULE_ID } from './schema';
import { SoGiaScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-28. Không lưu bản ghi nên không có `summarizeRecord`.
export const soGia: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.so-gia.title',
  summary: 'modules.so-gia.summary',
  icon: { ios: 'scalemass', android: 'scale' },
  tone: 'blue',
  // Người đi chợ; chưa có nghề gia đình nên đặt cạnh Lãi vay thật và Sổ mừng cưới.
  trades: ['lam-ca'],
  status: 'available',
  Screen: SoGiaScreen,
};
