// Cửa hàng mua gói (US-11). Mua một lần, không tiêu hao. Nhà cung cấp là RevenueCat; SDK nối ở US-11 phần 2.
// Bản hiện tại chưa kết nối cửa hàng: mọi lần mua hay khôi phục trả `unavailable`, app chạy như bản miễn phí.
import type { PackId } from '@/core/entitlements';

export type PurchaseOutcome =
  /** Mua xong; `owned` là mọi gói tài khoản store đang có. */
  | { kind: 'purchased'; owned: readonly PackId[] }
  | { kind: 'cancelled' }
  | { kind: 'failed' }
  | { kind: 'unavailable' };

export type RestoreOutcome = { kind: 'restored'; owned: readonly PackId[] } | { kind: 'failed' } | { kind: 'unavailable' };

export interface PurchaseClient {
  purchase(pack: PackId): Promise<PurchaseOutcome>;
  /** Khôi phục giao dịch đã mua với tài khoản store trên máy (AC 4). */
  restore(): Promise<RestoreOutcome>;
}

/** Chưa có cửa hàng: không mua, không khôi phục được. */
export const unavailablePurchaseClient: PurchaseClient = {
  purchase: async () => ({ kind: 'unavailable' }),
  restore: async () => ({ kind: 'unavailable' }),
};
