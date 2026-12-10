// Lớp quảng cáo duy nhất (US-11). Nhà cung cấp chưa chốt: bản hiện tại không có banner và không có quảng cáo có
// thưởng (`noAdsProvider`), không cài SDK của bên nào. Quảng cáo chỉ ở Trang chủ và Đã lưu, không bao giờ trong
// màn tính, và tắt hẳn khi đã mua bất kỳ gói nào (AC 6; component AdSlot hỏi lớp quyền).
import type { ComponentType } from 'react';

/** Chỗ đặt banner. Màn tính không có chỗ nào. */
export type AdPlacement = 'home' | 'saved';

export type BannerProps = {
  placement: AdPlacement;
  /** Banner đã tải và sẵn sàng hiện. */
  onLoad: () => void;
  /** Không tải được: chỗ đặt thu lại (AC 9). */
  onError: () => void;
};

/** `rewarded`: xem hết. `skipped`: bỏ ngang, không thưởng (AC 8). `unavailable`: không tải được. */
export type RewardedOutcome = 'rewarded' | 'skipped' | 'unavailable';

export interface AdsProvider {
  /** Banner của nhà cung cấp; `null` khi không có. Chỉ mang mã chỗ đặt, không dữ liệu người dùng. */
  Banner: ComponentType<BannerProps> | null;
  /** Có quảng cáo có thưởng để đề nghị người dùng xem. */
  rewardedAvailable(): boolean;
  showRewarded(): Promise<RewardedOutcome>;
}

/** Chưa chốt nhà cung cấp: không quảng cáo nào. */
export const noAdsProvider: AdsProvider = {
  Banner: null,
  rewardedAvailable: () => false,
  showRewarded: async () => 'unavailable',
};
