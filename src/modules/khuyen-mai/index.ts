import { ModulePlaceholder } from '@/components/module-placeholder';
import type { ModuleDefinition } from '@/core/module-registry';

// Đăng ký vào sổ module. Màn tính thật thay ModulePlaceholder ở story của module.
export const khuyenMai: ModuleDefinition = {
  id: 'khuyen-mai',
  title: 'modules.khuyen-mai.title',
  summary: 'modules.khuyen-mai.summary',
  icon: { ios: 'tag', android: 'sell' },
  trades: ['ban-hang'],
  status: 'available',
  Screen: ModulePlaceholder,
};
