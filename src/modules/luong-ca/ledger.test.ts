import type { ShiftFactors } from './calc';
import {
  calendarWeeks,
  monthPay,
  readMonths,
  readTerms,
  setDay,
  setTermsFrom,
  shiftMonth,
  suggestedEntry,
  sumHours,
  termsFor,
  weekdayOf,
} from './ledger';
import type { DayEntry, MonthData, Months, Terms, TermsEntry } from './schema';

const FACTORS: ShiftFactors = { overtimeWeekday: 1.5, overtimeRestDay: 2, overtimeHoliday: 3, nightExtra: 0.3 };
const TERMS: Terms = { mode: 'monthly', salary: 7800000, standardDays: 26, hoursPerDay: 8, allowance: 500000, factors: FACTORS };

const day = (overtime = 0): DayEntry => ({ shift: 'day', kind: 'normal', overtime });
const night = (): DayEntry => ({ shift: 'night', kind: 'normal', overtime: 0 });

/**
 * Tháng 12/2026 theo user journey: 26 ngày đi ca thường (5 ca đêm, 5 ngày tăng ca 2 giờ), làm Chủ nhật 20/12,
 * nghỉ thứ Hai 28/12, các Chủ nhật khác nghỉ.
 */
function december(): MonthData {
  const days: Record<string, DayEntry> = {};
  for (let d = 1; d <= 31; d += 1) {
    const sunday = weekdayOf('2026-12', d) === 6;
    if (d === 20) days[d] = { shift: 'day', kind: 'rest', overtime: 0 };
    else if (sunday || d === 28) days[d] = { shift: 'off', kind: sunday ? 'rest' : 'normal', overtime: 0 };
    else if (d >= 7 && d <= 11) days[d] = night();
    else days[d] = day([1, 3, 15, 17, 22].includes(d) ? 2 : 0);
  }
  return { days, slip: null };
}

describe('sumHours và monthPay', () => {
  it('user journey: 26 ngày công, 10 giờ tăng ca, 40 giờ ca đêm, 8 giờ làm ngày nghỉ thì tổng là 9.912.500 đ', () => {
    const { hours, pay } = monthPay(TERMS, december());
    expect(hours).toMatchObject({ paidDays: 26, overtimeWeekdayHours: 10, nightHours: 40, overtimeRestDayHours: 8, overtimeHolidayHours: 0 });
    expect(pay).toMatchObject({ status: 'ok', hourlyRate: 37500, base: 7800000, overtimeWeekday: 562500, night: 450000, overtimeRestDay: 600000, total: 9912500 });
  });

  it('AC 3: ngày chưa chấm và ngày đã chấm nghỉ đều không có công', () => {
    const marked = { '2': day(), '3': { shift: 'off', kind: 'normal', overtime: 0 } } as const;
    expect(sumHours(marked, 8)).toMatchObject({ paidDays: 1, markedDays: 2 });
    expect(sumHours({ '2': day() }, 8)).toMatchObject({ paidDays: 1, markedDays: 1 });
  });

  it('nghỉ ngày lễ vẫn có công; đi ca ngày lễ có công và cả giờ ca lẫn giờ tăng ca tính hệ số ngày lễ', () => {
    const hours = sumHours({ '1': { shift: 'off', kind: 'holiday', overtime: 0 }, '2': { shift: 'night', kind: 'holiday', overtime: 2 } }, 8);
    expect(hours).toMatchObject({ paidDays: 2, overtimeHolidayHours: 10, nightHours: 8, overtimeWeekdayHours: 0 });
  });

  it('đi ca ngày nghỉ: không có công thường, cả giờ ca lẫn giờ tăng ca tính hệ số ngày nghỉ', () => {
    expect(sumHours({ '6': { shift: 'day', kind: 'rest', overtime: 1.5 } }, 8)).toMatchObject({ paidDays: 0, overtimeRestDayHours: 9.5 });
  });
});

describe('điều khoản theo tháng (AC 4)', () => {
  const first: TermsEntry[] = [{ ...TERMS, from: '2026-10' }];

  it('sửa hệ số ở tháng 12 không đổi tháng 11 đã qua, áp dụng cho tháng 12 và các tháng sau', () => {
    const edited = setTermsFrom(first, '2026-12', { ...TERMS, factors: { ...FACTORS, overtimeWeekday: 2 } });
    expect(termsFor(edited, '2026-11')?.factors.overtimeWeekday).toBe(1.5);
    expect(termsFor(edited, '2026-12')?.factors.overtimeWeekday).toBe(2);
    expect(termsFor(edited, '2027-03')?.factors.overtimeWeekday).toBe(2);
    const november = { days: { '2': day(10) }, slip: null };
    expect(monthPay(termsFor(edited, '2026-11') as Terms, november).pay).toMatchObject({ overtimeWeekday: 562500 });
  });

  it('sửa ở tháng trước một lần tăng lương đã đặt thì giữ mức lương mới của tháng sau', () => {
    const raised = setTermsFrom(first, '2027-01', { ...TERMS, salary: 8200000 });
    const edited = setTermsFrom(raised, '2026-12', { ...TERMS, factors: { ...FACTORS, nightExtra: 0.35 } });
    expect(termsFor(edited, '2026-12')).toMatchObject({ salary: 7800000, factors: { nightExtra: 0.35 } });
    expect(termsFor(edited, '2027-01')).toMatchObject({ salary: 8200000, factors: { nightExtra: 0.35 } });
    expect(termsFor(edited, '2026-11')).toMatchObject({ salary: 7800000, factors: { nightExtra: 0.3 } });
  });

  it('chưa có điều khoản thì tạo bản đầu; tháng trước bản đầu dùng bản đầu', () => {
    const created = setTermsFrom([], '2026-11', TERMS);
    expect(created).toEqual([{ ...TERMS, from: '2026-11' }]);
    expect(termsFor(created, '2026-05')).toEqual(TERMS);
    expect(termsFor([], '2026-11')).toBeNull();
  });

  it('đọc lại điều khoản đã lưu theo thứ tự tháng; bản hỏng thì bỏ', () => {
    const stored = [{ ...TERMS, from: '2027-01', salary: 8200000 }, { ...TERMS, from: '2026-10' }, { from: 'hỏng' }];
    expect(readTerms(stored as never, FACTORS).map((entry) => entry.from)).toEqual(['2026-10', '2027-01']);
  });
});

describe('sổ chấm ca', () => {
  it('AC 6: dữ liệu 12 tháng gần nhất đọc lại nguyên vẹn', () => {
    let months: Months = {};
    for (let i = 0; i < 12; i += 1) months = setDay(months, shiftMonth('2026-11', -i), 2, day(i));
    const read = readMonths(JSON.parse(JSON.stringify(months)));
    expect(Object.keys(read)).toHaveLength(12);
    expect(read['2025-12']?.days['2']).toEqual(day(11));
    expect(read['2026-11']?.days['2']).toEqual(day(0));
  });

  it('bỏ chấm một ngày thì ngày đó trở lại chưa chấm; chấm nghỉ thì bỏ giờ tăng ca', () => {
    let months = setDay({}, '2026-11', 3, { shift: 'off', kind: 'normal', overtime: 4 });
    expect(months['2026-11']?.days['3']).toEqual({ shift: 'off', kind: 'normal', overtime: 0 });
    months = setDay(months, '2026-11', 3, null);
    expect(months['2026-11']?.days).toEqual({});
  });

  it('ngày hỏng hoặc ngoài tháng thì bỏ', () => {
    const read = readMonths({ '2026-11': { days: { '31': day(), '4': { shift: 'x' }, '5': day(2) } } } as never);
    expect(read['2026-11']?.days).toEqual({ '5': day(2) });
  });
});

describe('lịch tháng', () => {
  it('tháng 11/2026 bắt đầu Chủ nhật: tuần đầu có 6 ô trống, 30 ngày nằm trong 6 tuần', () => {
    const weeks = calendarWeeks('2026-11');
    expect(weeks[0]).toEqual([null, null, null, null, null, null, 1]);
    expect(weeks).toHaveLength(6);
    expect(weeks[5]?.[0]).toBe(30);
  });

  it('ca gợi ý: Chủ nhật là ngày nghỉ, ca theo ngày đi làm gần nhất trước đó', () => {
    const data: MonthData = { days: { '9': night(), '10': { shift: 'off', kind: 'normal', overtime: 0 } }, slip: null };
    expect(suggestedEntry(data, '2026-11', 11)).toEqual({ shift: 'night', kind: 'normal', overtime: 0 });
    expect(suggestedEntry(data, '2026-11', 15)).toEqual({ shift: 'night', kind: 'rest', overtime: 0 });
    expect(suggestedEntry(data, '2026-11', 2)).toEqual({ shift: 'day', kind: 'normal', overtime: 0 });
  });
});
