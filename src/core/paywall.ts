// Thao tác bị chặn bởi giới hạn bản miễn phí, chờ màn Mua gói đóng (US-11, AC 1, AC 2).
// Màn đang mở (ví dụ Lãi sàn) vẫn nằm dưới màn Mua gói nên giữ nguyên mọi số đã nhập. Khi màn Mua gói
// đóng: nếu thao tác đã được phép (vừa mua gói) thì hoàn tất tự động, không thì bỏ, người dùng làm lại sau.

/** Nơi mở màn Mua gói, gửi kèm sự kiện `paywall_shown`. */
export const paywallSources = ['record-limit', 'remove-logo', 'backup', 'settings', 'document-branding'] as const;
export type PaywallSource = (typeof paywallSources)[number];

export type PaywallIntent = {
  /** Thao tác đã được phép chưa, hỏi lớp quyền lúc màn Mua gói đóng. */
  canResume: () => boolean;
  resume: () => void;
};

export interface Paywall {
  /** Giữ thao tác đang dở; thao tác giữ trước đó (nếu có) bị thay. */
  hold(intent: PaywallIntent): void;
  /** Màn Mua gói đóng: hoàn tất thao tác nếu đã được phép, rồi bỏ nó. */
  settle(): void;
  /** Màn Mua gói gắn vào cây: hủy lần giải quyết đã hẹn bởi `release`. */
  retain(): void;
  /**
   * Màn Mua gói gỡ khỏi cây: giải quyết sau lượt hiện tại. Strict Mode gỡ rồi gắn lại hiệu ứng ngay trong cùng
   * lượt, nên `retain` kịp hủy và thao tác đang dở không bị bỏ sớm.
   */
  release(): void;
}

export function createPaywall(): Paywall {
  let pending: PaywallIntent | null = null;
  let mounted = 0;
  const settle = () => {
    const intent = pending;
    pending = null;
    if (intent?.canResume()) intent.resume();
  };
  return {
    hold(intent) {
      pending = intent;
    },
    settle,
    retain() {
      mounted += 1;
    },
    release() {
      mounted -= 1;
      queueMicrotask(() => {
        if (mounted <= 0) settle();
      });
    },
  };
}

export function parsePaywallSource(value: unknown): PaywallSource {
  return paywallSources.find((source) => source === value) ?? 'settings';
}

/** Đường tới màn Mua gói; `module` là mã module đã đầy khi nguồn là giới hạn bản ghi. */
export function paywallHref(source: PaywallSource, module?: string) {
  return { pathname: '/purchase' as const, params: module ? { source, module } : { source } };
}
