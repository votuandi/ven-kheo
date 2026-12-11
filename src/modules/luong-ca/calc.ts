// Hàm tính của Lương ca (US-20): lương giờ, từng dòng lương tháng và chênh lệch với phiếu lương thật.
// Hàm thuần, mọi tham số (kể cả hệ số) qua đối số.
import { roundMoney } from '@/core/money';

/** Hệ số tính lương. Tỷ lệ dạng thập phân: 1.5 = 150%. `nightExtra` là phần cộng thêm cho giờ làm đêm. */
export type ShiftFactors = {
  overtimeWeekday: number;
  overtimeRestDay: number;
  overtimeHoliday: number;
  nightExtra: number;
};

export type SalaryMode = 'monthly' | 'hourly';

export type ShiftPayInput = {
  /** `monthly`: `salary` là lương tháng cho đủ ngày công chuẩn. `hourly`: `salary` là lương mỗi giờ. */
  mode: SalaryMode;
  salary: number;
  standardDays: number;
  /** Giờ của một ca; có thể lẻ (7,5). */
  hoursPerDay: number;
  /** Số ngày được trả lương cơ bản: ngày đi ca thường và ngày nghỉ lễ. Ngày chưa chấm không tính (AC 3). */
  paidDays: number;
  overtimeWeekdayHours: number;
  /** Số giờ làm ca đêm, được cộng thêm `nightExtra`. */
  nightHours: number;
  overtimeRestDayHours: number;
  overtimeHolidayHours: number;
  allowance: number;
  factors: ShiftFactors;
};

/** Các dòng lương theo thứ tự hiện trên màn, trên phiếu so sánh. Tổng bằng đúng tổng các dòng. */
export const PAY_LINES = ['base', 'overtimeWeekday', 'night', 'overtimeRestDay', 'overtimeHoliday', 'allowance'] as const;
export type PayLine = (typeof PAY_LINES)[number];
export type PayLines = Record<PayLine, number>;

export type ShiftPay = ({ status: 'ok'; hourlyRate: number; total: number } & PayLines) | { status: 'invalidTerms' };

type RateInput = Pick<ShiftPayInput, 'mode' | 'salary' | 'standardDays' | 'hoursPerDay'>;

/** Lương mỗi giờ (AC 1), làm tròn đến 1 đ. `null` khi ngày công chuẩn hay giờ mỗi ngày bằng 0. */
export function hourlyRateOf(input: RateInput): number | null {
  if (input.mode === 'hourly') return input.salary;
  if (input.standardDays <= 0 || input.hoursPerDay <= 0) return null;
  return roundMoney(input.salary / (input.standardDays * input.hoursPerDay));
}

/** Lương dự kiến của một tháng (AC 2). Mỗi dòng làm tròn một lần đến 1 đ; tổng cộng các dòng đã làm tròn. */
export function shiftPay(input: ShiftPayInput): ShiftPay {
  const hourlyRate = hourlyRateOf(input);
  if (hourlyRate === null || input.hoursPerDay <= 0) return { status: 'invalidTerms' };
  const base =
    input.mode === 'monthly'
      ? input.paidDays >= input.standardDays
        ? input.salary
        : roundMoney((input.salary * input.paidDays) / input.standardDays)
      : roundMoney(hourlyRate * input.hoursPerDay * input.paidDays);
  const hours = (count: number, factor: number) => roundMoney(count * hourlyRate * factor);
  const lines: PayLines = {
    base,
    overtimeWeekday: hours(input.overtimeWeekdayHours, input.factors.overtimeWeekday),
    night: hours(input.nightHours, input.factors.nightExtra),
    overtimeRestDay: hours(input.overtimeRestDayHours, input.factors.overtimeRestDay),
    overtimeHoliday: hours(input.overtimeHolidayHours, input.factors.overtimeHoliday),
    allowance: input.allowance,
  };
  const total = PAY_LINES.reduce((sum, line) => sum + lines[line], 0);
  return { status: 'ok', hourlyRate, ...lines, total };
}

export type SlipDiff = { expected: number; actual: number; diff: number };

/** Số trên phiếu lương thật; dòng bỏ trống là phiếu không có dòng đó (0 đ). */
export type SlipEntry = Record<PayLine, number | null>;

/** Chênh lệch từng dòng và tổng giữa phiếu lương thật và số app tính (AC 5). `diff` âm là phiếu trả thiếu. */
export function compareSlip(expected: PayLines, slip: SlipEntry): { lines: Record<PayLine, SlipDiff>; total: SlipDiff } {
  const lines = {} as Record<PayLine, SlipDiff>;
  const total: SlipDiff = { expected: 0, actual: 0, diff: 0 };
  for (const line of PAY_LINES) {
    const actual = slip[line] ?? 0;
    lines[line] = { expected: expected[line], actual, diff: actual - expected[line] };
    total.expected += expected[line];
    total.actual += actual;
  }
  total.diff = total.actual - total.expected;
  return { lines, total };
}
