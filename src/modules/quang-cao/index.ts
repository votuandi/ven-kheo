import { ModulePlaceholder } from '@/components/module-placeholder';
import type { ModuleDefinition } from '@/core/module-registry';

// Đăng ký vào sổ module. Màn tính thật thay ModulePlaceholder ở story của module.
export const quangCao: ModuleDefinition = {
  id: 'quang-cao',
  title: 'modules.quang-cao.title',
  summary: 'modules.quang-cao.summary',
  icon: { ios: 'megaphone', android: 'campaign' },
  trades: ['ban-hang'],
  status: 'available',
  Screen: ModulePlaceholder,
};
