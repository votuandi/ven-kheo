import { ModulePlaceholder } from '@/components/module-placeholder';
import type { ModuleDefinition } from '@/core/module-registry';

// Đăng ký vào sổ module. Màn tính thật thay ModulePlaceholder ở story của module.
export const giaHandmade: ModuleDefinition = {
  id: 'gia-handmade',
  title: 'modules.gia-handmade.title',
  summary: 'modules.gia-handmade.summary',
  icon: { ios: 'scissors', android: 'content_cut' },
  trades: ['ban-hang', 'handmade'],
  status: 'available',
  Screen: ModulePlaceholder,
};
