// Lớp đo lường duy nhất. Sự kiện chỉ mang mã module hoặc mã nghề và loại thao tác (quy tắc 6),
// không mang tên sản phẩm hay số tiền. Nhà cung cấp chưa chốt: bản hiện tại chỉ ghi cục bộ.
export type AnalyticsEvents = {
  /** Chạm một module sắp có (US-02, AC 4). */
  module_interest: { module: string };
};

export type AnalyticsEventName = keyof AnalyticsEvents;

export type AnalyticsEntry = {
  [E in AnalyticsEventName]: { event: E; props: AnalyticsEvents[E] };
}[AnalyticsEventName];

export interface Analytics {
  track<E extends AnalyticsEventName>(event: E, props: AnalyticsEvents[E]): void;
}

/** Ghi sự kiện vào bộ nhớ của phiên. Thay bằng nhà cung cấp thật sau khi chủ dự án chốt. */
export function createLocalAnalytics(): Analytics & { entries(): readonly AnalyticsEntry[] } {
  const log: AnalyticsEntry[] = [];
  return {
    track(event, props) {
      log.push({ event, props } as AnalyticsEntry);
    },
    entries: () => log,
  };
}
