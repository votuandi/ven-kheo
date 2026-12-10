// Lớp quyền duy nhất quyết định tính năng trả phí (quy tắc 9). Màn hình hỏi lớp này, không tự kiểm gói.
// Mua gói và khôi phục là US-11; trước đó app chạy như bản miễn phí.
export type PaidFeature =
  /** Tắt logo Vén Khéo ở chân ảnh chia sẻ (US-09, AC 5). */
  'removeLogo';

export interface Entitlements {
  has(feature: PaidFeature): boolean;
}

/** Bản miễn phí: chưa mở tính năng trả phí nào. */
export const freeEntitlements: Entitlements = { has: () => false };
