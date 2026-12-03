import type { ModuleDefinition } from '@/core/module-registry';

// Đăng ký vào sổ module. Module sắp có: chỉ khai báo để hiện ở Khám phá.
export const nhapHang: ModuleDefinition = {
  id: 'nhap-hang',
  title: 'modules.nhap-hang.title',
  summary: 'modules.nhap-hang.summary',
  icon: { ios: 'shippingbox', android: 'inventory_2' },
  trades: ['quan-an'],
  status: 'coming-soon',
};
