// Cửa hàng mua gói (US-11). Mua một lần, không tiêu hao. Nhà cung cấp là RevenueCat (src/core/revenuecat.ts);
// màn hình chỉ thấy giao diện này. Chưa có khóa RevenueCat thì dùng `unavailablePurchaseClient`: mọi lần mua
// hay khôi phục trả `unavailable`, app chạy như bản miễn phí.
import { packIds, type Entitlements, type PackId, type PurchaseOption } from '@/core/entitlements';

export type PurchaseOutcome =
  /** Mua xong; `owned` là mọi gói tài khoản store đang có. */
  | { kind: 'purchased'; owned: readonly PackId[] }
  | { kind: 'cancelled' }
  /** Store nhận đơn nhưng chưa thu tiền (ví dụ trả tiền mặt ở cửa hàng tiện lợi trên Google Play). */
  | { kind: 'pending' }
  | { kind: 'failed' }
  | { kind: 'unavailable' };

export type RestoreOutcome = { kind: 'restored'; owned: readonly PackId[] } | { kind: 'failed' } | { kind: 'unavailable' };

/** Giá store trả về, đã định dạng theo store (kể cả khuyến mãi store đang áp dụng, AC 7). */
export type StorePrices = Partial<Record<PurchaseOption, string>>;

export interface PurchaseClient {
  /** Giá từng lựa chọn theo store; lựa chọn store không trả về thì vắng mặt. */
  prices(): Promise<StorePrices>;
  purchase(option: PurchaseOption): Promise<PurchaseOutcome>;
  /** Khôi phục giao dịch đã mua với tài khoản store trên máy (AC 4). */
  restore(): Promise<RestoreOutcome>;
  /** Gói tài khoản store đang có, để đối chiếu bộ đệm khi có mạng; `null` khi chưa hỏi được store. */
  owned(): Promise<readonly PackId[] | null>;
}

/** Chưa có cửa hàng: không giá, không mua, không khôi phục được. */
export const unavailablePurchaseClient: PurchaseClient = {
  prices: async () => ({}),
  purchase: async () => ({ kind: 'unavailable' }),
  restore: async () => ({ kind: 'unavailable' }),
  owned: async () => null,
};

/**
 * Đối chiếu bộ đệm quyền với store (AC 5). Gói mua một lần, không tiêu hao, nên đối chiếu chỉ thêm gói, không bao
 * giờ bớt: store trả về rỗng (entitlement chưa nối đúng trên RevenueCat, dữ liệu khách hàng chưa đồng bộ) không được
 * làm người đã trả tiền mất gói. Hệ quả: hoàn tiền hay thu hồi giao dịch không tự gỡ gói ở bản này.
 * Store không trả lời (mất mạng, chưa nối store) thì giữ nguyên bộ đệm.
 */
export async function syncOwnedPacks(client: PurchaseClient, entitlements: Pick<Entitlements, 'owned' | 'grant'>): Promise<void> {
  let fromStore: readonly PackId[] | null;
  try {
    fromStore = await client.owned();
  } catch {
    return;
  }
  if (!fromStore) return;
  const cached = entitlements.owned();
  if (fromStore.every((pack) => cached.includes(pack))) return;
  entitlements.grant(packIds.filter((pack) => cached.includes(pack) || fromStore.includes(pack)));
}
