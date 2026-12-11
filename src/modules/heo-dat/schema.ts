// Kiểu dữ liệu của module Heo đất (Ghi nhớ tiền để dành).
// Lưu trong cài đặt trên máy (src/core/preferences.ts), nên sao lưu và khôi phục (US-12) mang theo.

export const MODULE_ID = 'heo-dat';

/** Khóa cài đặt lưu danh sách heo đất và lịch sử bỏ tiền. */
export const BOOK_KEY = 'heo-dat.book';

/** Hoàn tác xóa một dòng lịch sử bỏ tiền trong 5 giây. */
export const UNDO_MS = 5000;

export type PiggyBank = {
  id: string;
  name: string;
  /** Số tiền đặt sẵn trong heo đất khi tạo, số nguyên đồng >= 0 (mặc định 0). */
  initialAmount: number;
  /** Mốc tạo heo đất, mili giây. */
  createdAt: number;
};

export type DepositEntry = {
  id: string;
  bankId: string;
  /** Số tiền bỏ vào, số nguyên đồng dương. */
  amount: number;
  note: string;
  /** Thời gian ngày giờ bỏ tiền cụ thể, mili giây. */
  at: number;
};

export type PiggyBook = {
  banks: readonly PiggyBank[];
  deposits: readonly DepositEntry[];
};
