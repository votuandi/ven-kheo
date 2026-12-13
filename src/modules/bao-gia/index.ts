import type { ModuleDefinition } from '@/core/module-registry';

import { summarizeRecord } from './record';
import { MODULE_ID } from './schema';
import { BaoGiaScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn tính: US-16.
export const baoGia: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.bao-gia.title',
  summary: 'modules.bao-gia.summary',
  icon: { ios: 'doc.text', android: 'request_quote' },
  tone: 'blue',
  trades: ['tho'],
  status: 'available',
  Screen: BaoGiaScreen,
  summarizeRecord,
};
