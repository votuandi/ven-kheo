// Sổ module cho test màn hình cần một module "Sắp có". Từ US-14 mọi module của bản đang làm đều đã có màn tính,
// nên test thay Nhập hàng bằng bản khai báo "Sắp có" như trước US-14 để giữ hành vi Trang chủ và Khám phá.
import type { ModuleDefinition } from '@/core/module-registry';
import { moduleRegistry } from '@/modules';

export const comingSoonModule: ModuleDefinition = {
  id: 'nhap-hang',
  title: 'modules.nhap-hang.title',
  summary: 'modules.nhap-hang.summary',
  icon: { ios: 'shippingbox', android: 'inventory_2' },
  trades: ['quan-an'],
  status: 'coming-soon',
};

/** Mọi module của app, riêng Nhập hàng ở trạng thái "Sắp có". */
export const modulesWithComingSoon: readonly ModuleDefinition[] = moduleRegistry.all.map((module) =>
  module.id === comingSoonModule.id ? comingSoonModule : module,
);
