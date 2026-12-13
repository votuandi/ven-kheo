import type { ModuleDefinition } from '@/core/module-registry';

import { MODULE_ID } from './schema';
import { SoNoScreen } from './screen';

// Đăng ký vào sổ module (US-02). Màn: US-26.
export const soNo: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.so-no.title',
  summary: 'modules.so-no.summary',
  icon: { ios: 'book.closed', android: 'menu_book' },
  tone: 'green',
  trades: ['ban-hang', 'quan-an'],
  status: 'available',
  Screen: SoNoScreen,
};
