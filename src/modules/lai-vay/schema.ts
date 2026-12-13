// Trạng thái màn và bản ghi của Lãi vay thật (US-24). Bản ghi chỉ giữ số đã nhập của một hoặc hai khoản vay.
import type { LoanKind } from './calc';

export const MODULE_ID = 'lai-vay';

export const periodUnits = ['month', 'year'] as const;
export type PeriodUnit = (typeof periodUnits)[number];

/** Một khoản vay đang nhập; mỗi ô giữ chuỗi đang hiện, ví dụ `12.000.000`, `12`, `1,5`. */
export type LoanForm = {
  kind: LoanKind;
  principal: string;
  months: string;
  /** Đơn vị kỳ hạn: tháng hoặc năm. */
  termUnit: PeriodUnit;
  /** Lãi suất được báo theo `rateUnit` (%/tháng hoặc %/năm). Dùng cho lãi phẳng và dư nợ giảm dần. */
  rate: string;
  /** Đơn vị lãi suất được báo: %/tháng hoặc %/năm. */
  rateUnit: PeriodUnit;
  /** Thời gian tính lãi thả nổi (tùy chọn). */
  floatingTerm: string;
  /** Đơn vị thời gian thả nổi: tháng hoặc năm. */
  floatingTermUnit: PeriodUnit;
  /** Lãi thả nổi dự kiến (cùng đơn vị `rateUnit`). */
  floatingRate: string;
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

export const EMPTY_LOAN: LoanForm = {
  kind: 'flat',
  principal: '',
  months: '',
  termUnit: 'month',
  rate: '',
  rateUnit: 'month',
  floatingTerm: '',
  floatingTermUnit: 'month',
  floatingRate: '',
  payment: '',
  fees: '',
};

export const EMPTY_STATE: LaiVayState = { a: EMPTY_LOAN, b: null, active: 'a' };
