// Kiểu dữ liệu của Sổ nợ (US-26): danh sách người và các lần ghi nợ, ghi trả. Lưu trong cài đặt trên máy
// (src/core/preferences.ts), nên sao lưu và khôi phục (US-12) mang theo.

export const MODULE_ID = 'so-no';

/** Khóa cài đặt: người và các lần ghi. */
export const BOOK_KEY = 'so-no.book';

/** Hoàn tác xóa một dòng ghi trong 5 giây (AC 4). */
export const UNDO_MS = 5000;

export const directions = ['owedToMe', 'iOwe'] as const;
/** `owedToMe`: khách nợ tôi. `iOwe`: tôi nợ người khác. */
export type Direction = (typeof directions)[number];

export const entryKinds = ['debt', 'payment'] as const;
/** `debt`: ghi thêm nợ. `payment`: ghi trả nợ. */
export type EntryKind = (typeof entryKinds)[number];

export type Person = { id: string; name: string; direction: Direction };

export type Entry = {
  id: string;
  personId: string;
  kind: EntryKind;
  /** Số tiền, số nguyên đồng dương. */
  amount: number;
  note: string;
  /** Ngày ghi, mili giây. */
  at: number;
  /** Mốc ngày giờ hẹn thông báo nhắc đòi nợ / nhắc trả nợ (mili giây), nếu có. */
  reminderAt?: number;
};

export type Book = { people: readonly Person[]; entries: readonly Entry[] };
