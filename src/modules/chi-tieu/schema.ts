// Kiểu dữ liệu của module Quản lý chi tiêu.
// Lưu trong cài đặt trên máy (src/core/preferences.ts), nên sao lưu và khôi phục (US-12) mang theo.

export const MODULE_ID = 'chi-tieu';

/** Khóa cài đặt lưu nhóm chi tiêu, tags và các khoản chi. */
export const BOOK_KEY = 'chi-tieu.book';

/** Hoàn tác xóa khoản chi trong 5 giây. */
export const UNDO_MS = 5000;

export const periods = ['day', 'week', 'month', 'quarter', 'year'] as const;
/** Chu kỳ thống kê và đối chiếu trên Dashboard. */
export type ExpensePeriod = (typeof periods)[number];

export type ExpenseCategory = {
  id: string;
  name: string;
};

export type ExpenseTag = {
  id: string;
  name: string;
};

export const tabs = ['list', 'calendar', 'dashboard'] as const;
export type ChiTieuTab = (typeof tabs)[number];
/** Tham số điều hướng `tab` chọn tab mở sẵn; thiếu hoặc lạ thì mở danh sách thu chi. */
export const TAB_PARAM = 'tab';

export const itemKinds = ['expense', 'income'] as const;
/** Khoản chi hoặc khoản thu. */
export type ItemKind = (typeof itemKinds)[number];

export type ExpenseItem = {
  id: string;
  title: string;
  /** Không có thì là khoản chi: sổ ghi trước khi có khoản thu không mang trường này. */
  kind?: ItemKind;
  /** Số tiền thu hoặc chi, số nguyên đồng dương. */
  amount: number;
  /** Mã nhóm chi tiêu (chuỗi rỗng nếu chưa phân nhóm). */
  categoryId: string;
  /** Danh sách mã tags gắn cho khoản chi. */
  tagIds: readonly string[];
  note: string;
  /** Địa điểm chi tiêu. */
  location: string;
  /** Thời gian ngày giờ chi tiêu, mili giây. */
  at: number;
};

export type ExpenseBook = {
  categories: readonly ExpenseCategory[];
  tags: readonly ExpenseTag[];
  items: readonly ExpenseItem[];
};
