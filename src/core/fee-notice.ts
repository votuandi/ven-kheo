// Dải báo bảng phí trên Trang chủ. Nguồn dữ liệu là bảng phí từ xa (US-10).
export type FeeNotice = {
  /** Tên sàn có phí vừa đổi, ví dụ "TikTok Shop". */
  platform: string;
  /** Ngày bảng phí mới có hiệu lực, mili giây. */
  changedAt: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
export const FEE_NOTICE_DAYS = 7;

/** Dải báo chỉ hiện trong 7 ngày sau khi bảng phí đổi. */
export function isFeeNoticeActive(notice: FeeNotice | null, now: number): notice is FeeNotice {
  if (!notice) return false;
  const age = now - notice.changedAt;
  return age >= 0 && age < FEE_NOTICE_DAYS * DAY_MS;
}

/** `03/08/2026` theo giờ máy. */
export function formatDate(ms: number): string {
  const date = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}
