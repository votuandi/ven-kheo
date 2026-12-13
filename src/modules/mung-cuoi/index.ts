import type { ModuleDefinition } from '@/core/module-registry';

import { MODULE_ID } from './schema';
import { MungCuoiScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn: US-27. Chưa có nghề gia đình nên tạm đặt cạnh Lãi vay thật (US-24).
export const mungCuoi: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.mung-cuoi.title',
  summary: 'modules.mung-cuoi.summary',
  icon: { ios: 'gift.fill', android: 'redeem' },
  tone: 'gold',
  trades: ['lam-ca'],
  status: 'available',
  Screen: MungCuoiScreen,
};
