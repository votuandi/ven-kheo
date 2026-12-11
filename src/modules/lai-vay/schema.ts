// Trạng thái màn và bản ghi của Lãi vay thật (US-24). Bản ghi chỉ giữ số đã nhập của một hoặc hai khoản vay.
import type { LoanKind } from './calc';

export const MODULE_ID = 'lai-vay';

/** Một khoản vay đang nhập; mỗi ô giữ chuỗi đang hiện, ví dụ `12.000.000`, `12`, `1,5`. */
export type LoanForm = {
  kind: LoanKind;
  principal: string;
  months: string;
  /** Lãi suất được báo mỗi tháng, phần trăm: `1,5`. Dùng cho lãi phẳng và dư nợ giảm dần. */
  rate: string;
  /** Tiền trả mỗi tháng, dùng khi chỉ biết tiền trả. */
  payment: string;
  /** Phí hồ sơ, bảo hiểm trả một lần lúc nhận tiền. */
  fees: string;
};

export const loanSlots = ['a', 'b'] as const;
export type LoanSlot = (typeof loanSlots)[number];

export type LaiVayState = {
  a: LoanForm;
  /** Khoản vay thứ hai để so sánh; `null` khi chưa so sánh. */
  b: LoanForm | null;
  /** Khoản đang sửa. */
  active: LoanSlot;
};

export const EMPTY_LOAN: LoanForm = { kind: 'flat', principal: '', months: '', rate: '', payment: '', fees: '' };

export const EMPTY_STATE: LaiVayState = { a: EMPTY_LOAN, b: null, active: 'a' };
