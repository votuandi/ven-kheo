import type { DocumentKind } from '@/core/document';
import type { PurchaseOption } from '@/core/entitlements';
import type { PaywallSource } from '@/core/paywall';

// Lớp đo lường duy nhất. Sự kiện chỉ mang mã module hoặc mã nghề và loại thao tác (quy tắc 6),
// không mang tên sản phẩm hay số tiền. Nhà cung cấp chưa chốt: bản hiện tại chỉ ghi cục bộ.
export type AnalyticsEvents = {
  /** Chạm một module sắp có (US-02, AC 4). */
  module_interest: { module: string };
  /** Chọn một nghề "Sắp có" ở màn Chọn nghề: đăng ký quan tâm (US-01, AC 5). */
  onboarding_interest: { trade: string };
  /** Lần đầu trong phiên người dùng có kết quả hợp lệ ở một module. `platform` là mã sàn (US-03, AC 10). */
  calc_completed: { module: string; platform?: string };
  /** Tệp bảng phí tải về bị bỏ qua: sai lược đồ hoặc phiên bản thấp hơn bản đang dùng (US-10, AC 3). */
  fee_config_rejected: { reason: 'schema' | 'version' };
  /** Người dùng lưu một bản ghi, mới hay lưu đè (US-08, AC 10). Không mang tên sản phẩm hay số tiền. */
  record_saved: { module: string };
  /** Người dùng gửi ảnh kết quả qua bảng chia sẻ hoặc lưu vào thư viện (US-09, AC 8). Không mang nội dung ảnh. */
  result_shared: { module: string; kind: 'share' | 'save' };
  /** Người dùng gửi hoặc lưu chứng từ PDF (US-15). Chỉ mang loại chứng từ, không mang nội dung hay tài khoản. */
  document_exported: { kind: DocumentKind; action: 'share' | 'save' };
  /** Màn Mua gói hiện ra; `source` là nơi mở, `module` là mã module đã đầy khi bị chặn lưu (US-11, AC 11). */
  paywall_shown: { source: PaywallSource; module?: string };
  /** Người dùng chạm mua; `pack` là mã lựa chọn mua, không giá (US-11, AC 11). */
  purchase_started: { pack: PurchaseOption };
  /** Store xác nhận giao dịch (US-11, AC 11). */
  purchase_completed: { pack: PurchaseOption };
  /** Mua không xong: hủy, chờ store, lỗi hoặc chưa nối store (US-11, AC 11). */
  purchase_failed: { pack: PurchaseOption; reason: 'cancelled' | 'pending' | 'failed' | 'unavailable' };
};

export type AnalyticsEventName = keyof AnalyticsEvents;

export type AnalyticsEntry = {
  [E in AnalyticsEventName]: { event: E; props: AnalyticsEvents[E] };
}[AnalyticsEventName];

export interface Analytics {
  track<E extends AnalyticsEventName>(event: E, props: AnalyticsEvents[E]): void;
  /** Gửi sự kiện chỉ lần đầu trong phiên (từ lúc mở app) cho mỗi `key`; các lần sau bỏ qua. */
  trackOnce<E extends AnalyticsEventName>(key: string, event: E, props: AnalyticsEvents[E]): void;
}

/** Ghi sự kiện vào bộ nhớ của phiên. Thay bằng nhà cung cấp thật sau khi chủ dự án chốt. */
export function createLocalAnalytics(): Analytics & { entries(): readonly AnalyticsEntry[] } {
  const log: AnalyticsEntry[] = [];
  const sent = new Set<string>();
  const track: Analytics['track'] = (event, props) => {
    log.push({ event, props } as AnalyticsEntry);
  };
  return {
    track,
    trackOnce(key, event, props) {
      if (sent.has(key)) return;
      sent.add(key);
      track(event, props);
    },
    entries: () => log,
  };
}

/** Khóa cài đặt của công tắc "Gửi số liệu sử dụng ẩn danh" (US-12); chưa có giá trị là đang bật. */
export const ANALYTICS_CONSENT_KEY = 'analytics.enabled';

/** Công tắc mặc định bật; chỉ `false` mới là tắt. */
export function analyticsAllowed(value: unknown): boolean {
  return value !== false;
}

/**
 * Lớp đo lường có công tắc của người dùng (US-12, AC 9): hỏi `enabled` ở mỗi sự kiện, nên tắt là ngừng gửi
 * ngay từ sự kiện kế tiếp. Sự kiện bị chặn không được nhớ là "đã gửi trong phiên".
 */
export function withConsent(inner: Analytics, enabled: () => boolean): Analytics {
  return {
    track(event, props) {
      if (enabled()) inner.track(event, props);
    },
    trackOnce(key, event, props) {
      if (enabled()) inner.trackOnce(key, event, props);
    },
  };
}
