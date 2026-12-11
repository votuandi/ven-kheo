// Sổ module cho test màn hình cần một module "Sắp có". Từ US-14 mọi module của bản đang làm đều đã có màn tính,
// nên test thay Nhập hàng bằng bản khai báo "Sắp có" như trước US-14 để giữ hành vi Trang chủ và Khám phá.
import type { ModuleDefinition } from '@/core/module-registry';
import type { TradeId } from '@/core/trades';
import { moduleRegistry } from '@/modules';

export const comingSoonModule: ModuleDefinition = {
  id: 'nhap-hang',
  title: 'modules.nhap-hang.title',
  summary: 'modules.nhap-hang.summary',
  icon: { ios: 'shippingbox', android: 'inventory_2' },
  trades: ['quan-an'],
  status: 'coming-soon',
};

/**
 * Từ US-20 nghề nào cũng có module. Test màn hình cần một nghề "Sắp có" (US-01 AC 5, AC 6) nên bỏ các module của
 * nghề làm ca, như trước US-20.
 */
export const comingSoonTrade: TradeId = 'lam-ca';

/** Mọi module của app trừ module của nghề làm ca. */
export const modulesWithComingSoonTrade: readonly ModuleDefinition[] = moduleRegistry.all.filter((module) => !module.trades.includes(comingSoonTrade));

/** Mọi module của app trừ module của nghề làm ca, riêng Nhập hàng ở trạng thái "Sắp có". */
export const modulesWithComingSoon: readonly ModuleDefinition[] = modulesWithComingSoonTrade.map((module) =>
  module.id === comingSoonModule.id ? comingSoonModule : module,
);
