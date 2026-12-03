import type { ModuleDefinition } from '@/core/module-registry';

// Đăng ký vào sổ module. Module sắp có: chỉ khai báo để hiện ở Khám phá.
export const giaVonMon: ModuleDefinition = {
  id: 'gia-von-mon',
  title: 'modules.gia-von-mon.title',
  summary: 'modules.gia-von-mon.summary',
  icon: { ios: 'fork.knife', android: 'restaurant' },
  trades: ['quan-an'],
  status: 'coming-soon',
};
