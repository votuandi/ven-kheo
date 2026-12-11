// Kiểu dữ liệu của Lương ca (US-20): điều khoản lương theo tháng áp dụng và sổ chấm ca từng tháng. Lưu trong cài
// đặt trên máy (src/core/preferences.ts), nên sao lưu và khôi phục (US-12) mang theo.
import type { SalaryMode, ShiftFactors, SlipEntry } from './calc';

export const MODULE_ID = 'luong-ca';

/** Khóa cài đặt: danh sách điều khoản lương, mỗi bản áp dụng từ một tháng. */
export const TERMS_KEY = 'luong-ca.terms';
/** Khóa cài đặt: tháng dạng `2026-11` → ngày đã chấm và phiếu lương thật. */
export const MONTHS_KEY = 'luong-ca.months';

export const salaryModes = ['monthly', 'hourly'] as const satisfies readonly SalaryMode[];

/** Ca của một ngày. `off`: đã chấm là nghỉ, khác với ngày chưa chấm (AC 3). */
export const shifts = ['day', 'night', 'off'] as const;
export type Shift = (typeof shifts)[number];

/** Loại ngày: ngày thường, ngày nghỉ hằng tuần, ngày lễ. */
export const dayKinds = ['normal', 'rest', 'holiday'] as const;
export type DayKind = (typeof dayKinds)[number];

export type DayEntry = {
  shift: Shift;
  kind: DayKind;
  /** Giờ tăng ca ngoài giờ của ca; có thể lẻ (1,5). */
  overtime: number;
};

export type MonthData = {
  /** Ngày trong tháng (`'9'`) → ca đã chấm. Ngày không có ở đây là chưa chấm. */
  days: Readonly<Record<string, DayEntry>>;
  /** Số trên phiếu lương thật (AC 5); `null` là chưa nhập. */
  slip: SlipEntry | null;
};

export type Months = Readonly<Record<string, MonthData>>;

/** Điều khoản lương: lương, ngày công, giờ mỗi ca, phụ cấp cố định và hệ số. */
export type Terms = {
  mode: SalaryMode;
  /** Lương tháng, hoặc lương mỗi giờ khi `mode` là `hourly`. */
  salary: number;
  standardDays: number;
  hoursPerDay: number;
  allowance: number;
  factors: ShiftFactors;
};

/** Điều khoản áp dụng từ tháng `from` (`2026-11`) đến trước bản kế tiếp (AC 4). */
export type TermsEntry = Terms & { from: string };

/** Ngày công chuẩn và giờ mỗi ca gợi ý khi thiết lập lần đầu. */
export const DEFAULT_STANDARD_DAYS = 26;
export const DEFAULT_HOURS_PER_DAY = 8;
