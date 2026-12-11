import { runVectors } from '@/test/vectors';

import { compareSlip, hourlyRateOf, PAY_LINES, shiftPay, type ShiftFactors, type ShiftPayInput } from './calc';

/** Vector của US-20: lương tháng, làm đủ ngày công chuẩn, không làm ngày lễ. */
type VectorInput = {
  monthlySalary: number;
  standardDays: number;
  hoursPerDay: number;
  overtimeWeekdayHours: number;
  nightHours: number;
  overtimeRestDayHours: number;
  allowance: number;
  factors: ShiftFactors;
};

const fromVector = (v: VectorInput): ShiftPayInput => ({
  mode: 'monthly',
  salary: v.monthlySalary,
  standardDays: v.standardDays,
  hoursPerDay: v.hoursPerDay,
  paidDays: v.standardDays,
  overtimeWeekdayHours: v.overtimeWeekdayHours,
  nightHours: v.nightHours,
  overtimeRestDayHours: v.overtimeRestDayHours,
  overtimeHolidayHours: 0,
  allowance: v.allowance,
  factors: v.factors,
});

// AC 1 và AC 2: ví dụ tính tay của US-20 trong spec/test-vectors.json.
runVectors<VectorInput>('US-20_luong_ca', (input) => shiftPay(fromVector(input)));

const FACTORS: ShiftFactors = { overtimeWeekday: 1.5, overtimeRestDay: 2, overtimeHoliday: 3, nightExtra: 0.3 };
const BASE: ShiftPayInput = {
  mode: 'monthly',
  salary: 7800000,
  standardDays: 26,
  hoursPerDay: 8,
  paidDays: 26,
  overtimeWeekdayHours: 0,
  nightHours: 0,
  overtimeRestDayHours: 0,
  overtimeHolidayHours: 0,
  allowance: 0,
  factors: FACTORS,
};

describe('hourlyRateOf', () => {
  it('AC 1: 7.800.000 đ cho 26 ngày công, 8 giờ mỗi ngày là 37.500 đ mỗi giờ', () => {
    expect(hourlyRateOf(BASE)).toBe(37500);
  });

  it('lương giờ thì dùng thẳng số đã nhập', () => {
    expect(hourlyRateOf({ ...BASE, mode: 'hourly', salary: 30000 })).toBe(30000);
  });

  it('chia không hết thì làm tròn đến 1 đ', () => {
    // 8.000.000 / 26 / 8 = 38.461,53...
    expect(hourlyRateOf({ ...BASE, salary: 8000000 })).toBe(38462);
  });

  it('ngày công hay giờ mỗi ngày bằng 0 thì không tính được', () => {
    expect(hourlyRateOf({ ...BASE, standardDays: 0 })).toBeNull();
    expect(hourlyRateOf({ ...BASE, hoursPerDay: 0 })).toBeNull();
  });
});

describe('shiftPay', () => {
  it('AC 3: ngày chưa chấm là không làm, lương cơ bản tính theo số ngày có công', () => {
    const pay = shiftPay({ ...BASE, paidDays: 13 });
    expect(pay).toMatchObject({ status: 'ok', base: 3900000, total: 3900000 });
  });

  it('chưa chấm ngày nào thì chỉ còn phụ cấp', () => {
    expect(shiftPay({ ...BASE, paidDays: 0, allowance: 500000 })).toMatchObject({ base: 0, total: 500000 });
  });

  it('lương tháng không vượt quá mức lương khi số ngày có công nhiều hơn ngày công chuẩn', () => {
    expect(shiftPay({ ...BASE, paidDays: 27 })).toMatchObject({ base: 7800000 });
  });

  it('lương giờ: lương cơ bản = lương giờ × giờ mỗi ngày × số ngày có công, không giới hạn ngày công chuẩn', () => {
    expect(shiftPay({ ...BASE, mode: 'hourly', salary: 30000, paidDays: 27 })).toMatchObject({ hourlyRate: 30000, base: 6480000 });
  });

  it('tăng ca ngày lễ theo hệ số ngày lễ', () => {
    expect(shiftPay({ ...BASE, overtimeHolidayHours: 8 })).toMatchObject({ overtimeHoliday: 900000, total: 8700000 });
  });

  it('giờ lẻ: 1,5 giờ tăng ca ngày thường', () => {
    expect(shiftPay({ ...BASE, overtimeWeekdayHours: 1.5 })).toMatchObject({ overtimeWeekday: 84375 });
  });

  it('hệ số sửa được: tăng ca ngày thường 200%', () => {
    expect(shiftPay({ ...BASE, overtimeWeekdayHours: 10, factors: { ...FACTORS, overtimeWeekday: 2 } })).toMatchObject({ overtimeWeekday: 750000 });
  });

  it('ngày công chuẩn bằng 0 thì báo thiết lập sai, không tính', () => {
    expect(shiftPay({ ...BASE, standardDays: 0 })).toEqual({ status: 'invalidTerms' });
  });

  it('bất biến: mọi dòng là số nguyên đồng và tổng bằng đúng tổng các dòng', () => {
    for (const salary of [5000000, 6123457, 7800000, 12345678]) {
      for (const hours of [0, 0.5, 1.25, 7, 13.75]) {
        const pay = shiftPay({
          ...BASE,
          salary,
          standardDays: 24,
          hoursPerDay: 7.5,
          paidDays: 19,
          overtimeWeekdayHours: hours,
          nightHours: hours * 2,
          overtimeRestDayHours: hours,
          overtimeHolidayHours: hours,
          allowance: 350000,
        });
        if (pay.status !== 'ok') throw new Error('phải tính được');
        const lines = PAY_LINES.map((line) => pay[line]);
        for (const amount of [...lines, pay.hourlyRate, pay.total]) expect(Number.isSafeInteger(amount)).toBe(true);
        expect(lines.reduce((sum, amount) => sum + amount, 0)).toBe(pay.total);
      }
    }
  });
});

describe('compareSlip', () => {
  const expected = { base: 7800000, overtimeWeekday: 562500, night: 450000, overtimeRestDay: 600000, overtimeHoliday: 0, allowance: 500000 };

  it('AC 5: phiếu thiếu dòng tăng ca ngày nghỉ thì chênh lệch dòng đó và tổng là −600.000 đ', () => {
    const result = compareSlip(expected, { ...expected, overtimeRestDay: null });
    expect(result.lines.overtimeRestDay).toEqual({ expected: 600000, actual: 0, diff: -600000 });
    expect(result.lines.base.diff).toBe(0);
    expect(result.total).toEqual({ expected: 9912500, actual: 9312500, diff: -600000 });
  });

  it('phiếu trả dư thì chênh lệch dương', () => {
    const result = compareSlip(expected, { ...expected, allowance: 700000 });
    expect(result.lines.allowance.diff).toBe(200000);
    expect(result.total.diff).toBe(200000);
  });

  it('bất biến: chênh lệch tổng bằng tổng chênh lệch các dòng', () => {
    const result = compareSlip(expected, { base: 7500000, overtimeWeekday: 600000, night: null, overtimeRestDay: 0, overtimeHoliday: 120000, allowance: 500000 });
    const sum = PAY_LINES.reduce((total, line) => total + result.lines[line].diff, 0);
    expect(result.total.diff).toBe(sum);
  });
});
