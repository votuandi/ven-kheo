// Kiểu dữ liệu của Sổ mừng cưới (US-27): sự kiện của mình, người và các phong bì đã nhận hay đã đi. Lưu trong cài
// đặt trên máy (src/core/preferences.ts), nên sao lưu và khôi phục (US-12) mang theo.

export const MODULE_ID = 'mung-cuoi';

/** Khóa cài đặt: sự kiện, người và các phong bì. */
export const BOOK_KEY = 'mung-cuoi.book';

/** Hoàn tác xóa một phong bì trong 5 giây, như Sổ nợ. */
export const UNDO_MS = 5000;

export const eventKinds = ['wedding', 'firstBirthday', 'housewarming'] as const;
/** Đám cưới, thôi nôi, tân gia. */
export type EventKind = (typeof eventKinds)[number];

/** Một sự kiện của mình, nơi nhận phong bì. `name` là tên sự kiện tự nhập (nếu có); không có thì lấy theo `kind`. */
export type GiftEvent = { id: string; kind: EventKind; name?: string; at: number };

export const tabs = ['received', 'given'] as const;
/** `received`: người khác mừng mình. `given`: mình đi mừng người khác. */
export type Tab = (typeof tabs)[number];

export type Person = { id: string; name: string; relation: string };

export type Gift = {
  id: string;
  personId: string;
  direction: Tab;
  /** Sự kiện của mình khi `direction` là `received`; `null` với khoản đã đi. */
  eventId: string | null;
  /** Số tiền, số nguyên đồng dương. */
  amount: number;
  /** Ngày ghi, mili giây. */
  at: number;
};

export type Book = { events: readonly GiftEvent[]; people: readonly Person[]; gifts: readonly Gift[] };
