import type { ModuleDefinition } from '@/core/module-registry';

import { MODULE_ID } from './schema';
import { ChiTieuScreen } from './screen';

// Đăng ký vào sổ module (US-02): Quản lý chi tiêu.
export const chiTieu: ModuleDefinition = {
  id: MODULE_ID,
  title: 'modules.chi-tieu.title',
  summary: 'modules.chi-tieu.summary',
  icon: { ios: 'chart.bar.doc.horizontal', android: 'receipt_long' },
  tone: 'green',
  trades: ['lam-ca', 'ban-hang', 'quan-an'],
  status: 'available',
  Screen: ChiTieuScreen,
};
