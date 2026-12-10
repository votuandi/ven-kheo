// Thông báo một câu hiện trên màn đang mở, sau khi màn trước đóng (US-11, AC 3: hủy hay lỗi thanh toán thì
// quay lại màn trước và báo lý do). Chuỗi là khóa dịch; NoticeHost ở gốc app vẽ và tự ẩn.
import type { TranslationKey } from '@/core/i18n';

export type Notice = { id: number; message: TranslationKey };

export interface Notices {
  current(): Notice | null;
  show(message: TranslationKey): void;
  dismiss(id: number): void;
  subscribe(listener: () => void): () => void;
}

export function createNotices(): Notices {
  let notice: Notice | null = null;
  let next = 1;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());
  return {
    current: () => notice,
    show(message) {
      notice = { id: next++, message };
      emit();
    },
    dismiss(id) {
      if (notice?.id !== id) return;
      notice = null;
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
