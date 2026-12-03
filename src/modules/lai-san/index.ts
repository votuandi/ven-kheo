import { ModulePlaceholder } from '@/components/module-placeholder';
import type { ModuleDefinition } from '@/core/module-registry';

// Đăng ký vào sổ module. Màn tính thật thay ModulePlaceholder ở story của module.
export const laiSan: ModuleDefinition = {
  id: 'lai-san',
  title: 'modules.lai-san.title',
  summary: 'modules.lai-san.summary',
  icon: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up' },
  trades: ['ban-hang', 'handmade'],
  status: 'available',
  Screen: ModulePlaceholder,
};
