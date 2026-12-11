// Sổ chấm ca của Lương ca: đọc điều khoản và số liệu tháng đã lưu, cộng giờ theo loại, dựng lương tháng. Hàm thuần.
import type { PreferenceValue } from '@/core/preferences';

import { PAY_LINES, shiftPay, type ShiftFactors, type ShiftPay, type ShiftPayInput, type SlipEntry } from './calc';
import { dayKinds, shifts, type DayEntry, type DayKind, type MonthData, type Months, type Terms, type TermsEntry } from './schema';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const amount = (value: unknown) => (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0);
const hours = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 24 ? value : 0);
const factor = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback);

const MONTH_KEY = /^\d{4}-\d{2}$/;

function parseFactors(value: unknown, fallback: ShiftFactors): ShiftFactors {
  const raw = isObject(value) ? value : {};
  return {
    overtimeWeekday: factor(raw.overtimeWeekday, fallback.overtimeWeekday),
    overtimeRestDay: factor(raw.overtimeRestDay, fallback.overtimeRestDay),
    overtimeHoliday: factor(raw.overtimeHoliday, fallback.overtimeHoliday),
    nightExtra: factor(raw.nightExtra, fallback.nightExtra),
  };
}

/**
 * Điều khoản đã lưu, xếp theo tháng áp dụng; bản hỏng thì bỏ. `fallbackFactors` chỉ để vá hệ số thiếu trong dữ liệu
 * hỏng: bản lưu bình thường luôn mang đủ hệ số, nên hệ số mặc định trong cấu hình đổi không làm đổi tháng cũ.
 */
export function readTerms(value: PreferenceValue | undefined, fallbackFactors: ShiftFactors): TermsEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: TermsEntry[] = [];
  for (const raw of value) {
    if (!isObject(raw) || typeof raw.from !== 'string' || !MONTH_KEY.test(raw.from)) continue;
    entries.push({
      from: raw.from,
      mode: raw.mode === 'hourly' ? 'hourly' : 'monthly',
      salary: amount(raw.salary),
      standardDays: amount(raw.standardDays),
      hoursPerDay: hours(raw.hoursPerDay),
      allowance: amount(raw.allowance),
      factors: parseFactors(raw.factors, fallbackFactors),
    });
  }
  return entries.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

const stripFrom = ({ from: _from, ...terms }: TermsEntry): Terms => terms;

/** Điều khoản dùng cho tháng `key`: bản gần nhất áp dụng từ tháng đó trở về trước; trước bản đầu tiên thì dùng bản đầu. */
export function termsFor(entries: readonly TermsEntry[], key: string): Terms | null {
  let found: TermsEntry | undefined;
  for (const entry of entries) if (entry.from <= key) found = entry;
  const chosen = found ?? entries[0];
  return chosen ? stripFrom(chosen) : null;
}

export type TermsPatch = Partial<Omit<Terms, 'factors'>> & { factors?: Partial<ShiftFactors> };

/** Phần khác nhau giữa điều khoản đang dùng và bản người dùng vừa sửa. */
export function diffTerms(before: Terms, after: Terms): TermsPatch {
  const patch: TermsPatch = {};
  for (const key of ['mode', 'salary', 'standardDays', 'hoursPerDay', 'allowance'] as const) {
    if (before[key] !== after[key]) Object.assign(patch, { [key]: after[key] });
  }
  const factors: Partial<ShiftFactors> = {};
  for (const key of Object.keys(after.factors) as (keyof ShiftFactors)[]) {
    if (before.factors[key] !== after.factors[key]) factors[key] = after.factors[key];
  }
  if (Object.keys(factors).length > 0) patch.factors = factors;
  return patch;
}

const applyPatch = (terms: TermsEntry, patch: TermsPatch): TermsEntry => ({ ...terms, ...patch, factors: { ...terms.factors, ...patch.factors } });

/**
 * Sửa điều khoản từ tháng `key` trở đi (AC 4): tháng trước đó giữ nguyên. Chỉ những gì vừa sửa được đè lên các bản
 * áp dụng sau tháng `key`, nên một lần tăng lương đã đặt cho tháng sau không bị mất. Chưa có bản nào thì tạo bản đầu.
 */
export function setTermsFrom(entries: readonly TermsEntry[], key: string, terms: Terms): TermsEntry[] {
  const current = termsFor(entries, key);
  if (current === null) return [{ ...terms, from: key }];
  const patch = diffTerms(current, terms);
  const hasOwn = entries.some((entry) => entry.from === key);
  const next = hasOwn ? [...entries] : [...entries, { ...current, from: key }];
  return next
    .map((entry) => (entry.from >= key ? applyPatch(entry, patch) : entry))
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

function parseDay(value: unknown): DayEntry | null {
  if (!isObject(value)) return null;
  const shift = shifts.find((item) => item === value.shift);
  const kind = dayKinds.find((item) => item === value.kind);
  if (!shift || !kind) return null;
  return { shift, kind, overtime: shift === 'off' ? 0 : hours(value.overtime) };
}

function parseSlip(value: unknown): SlipEntry | null {
  if (!isObject(value)) return null;
  const slip = {} as SlipEntry;
  for (const line of PAY_LINES) {
    const raw = value[line];
    slip[line] = typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 0 ? raw : null;
  }
  return slip;
}

export const emptyMonth: MonthData = { days: {}, slip: null };

/** Sổ chấm ca đã lưu; tháng hay ngày hỏng thì bỏ. Không xóa tháng cũ (AC 6). */
export function readMonths(value: PreferenceValue | undefined): Months {
  if (!isObject(value)) return {};
  const months: Record<string, MonthData> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!MONTH_KEY.test(key) || !isObject(raw)) continue;
    const days: Record<string, DayEntry> = {};
    if (isObject(raw.days)) {
      for (const [day, entry] of Object.entries(raw.days)) {
        const parsed = parseDay(entry);
        if (parsed && /^\d{1,2}$/.test(day) && Number(day) >= 1 && Number(day) <= daysInMonth(key)) days[String(Number(day))] = parsed;
      }
    }
    months[key] = { days, slip: parseSlip(raw.slip) };
  }
  return months;
}

export function monthData(months: Months, key: string): MonthData {
  return months[key] ?? emptyMonth;
}

/** Chấm hoặc bỏ chấm (`null`) một ngày, trả sổ mới. */
export function setDay(months: Months, key: string, day: number, entry: DayEntry | null): Months {
  const current = monthData(months, key);
  const { [String(day)]: _old, ...rest } = current.days;
  const days = entry ? { ...rest, [String(day)]: entry.shift === 'off' ? { ...entry, overtime: 0 } : entry } : rest;
  return { ...months, [key]: { ...current, days } };
}

export function setSlip(months: Months, key: string, slip: SlipEntry | null): Months {
  return { ...months, [key]: { ...monthData(months, key), slip } };
}

export type MonthHours = Pick<
  ShiftPayInput,
  'paidDays' | 'overtimeWeekdayHours' | 'nightHours' | 'overtimeRestDayHours' | 'overtimeHolidayHours'
> & { markedDays: number };

/**
 * Cộng các ngày đã chấm thành ngày công và số giờ theo loại. Ngày chưa chấm là không làm (AC 3).
 * - Đi ca ngày thường: một ngày công; giờ tăng ca tính hệ số tăng ca ngày thường.
 * - Đi ca ngày nghỉ, ngày lễ: cả giờ ca và giờ tăng ca tính hệ số ngày nghỉ, ngày lễ. Ngày lễ còn được trả lương
 *   cơ bản như ngày nghỉ lễ.
 * - Nghỉ ngày lễ: một ngày công (nghỉ lễ hưởng nguyên lương). Nghỉ ngày khác: không tính.
 * - Ca đêm: giờ ca được cộng phần ca đêm, ở loại ngày nào cũng vậy.
 */
export function sumHours(days: MonthData['days'], hoursPerDay: number): MonthHours {
  const total: MonthHours = { paidDays: 0, overtimeWeekdayHours: 0, nightHours: 0, overtimeRestDayHours: 0, overtimeHolidayHours: 0, markedDays: 0 };
  for (const entry of Object.values(days)) {
    total.markedDays += 1;
    if (entry.shift === 'off') {
      if (entry.kind === 'holiday') total.paidDays += 1;
      continue;
    }
    if (entry.shift === 'night') total.nightHours += hoursPerDay;
    if (entry.kind === 'normal') {
      total.paidDays += 1;
      total.overtimeWeekdayHours += entry.overtime;
    } else if (entry.kind === 'rest') {
      total.overtimeRestDayHours += hoursPerDay + entry.overtime;
    } else {
      total.paidDays += 1;
      total.overtimeHolidayHours += hoursPerDay + entry.overtime;
    }
  }
  return total;
}

export type MonthPay = { hours: MonthHours; pay: ShiftPay };

/** Lương dự kiến của tháng theo điều khoản áp dụng cho tháng đó. */
export function monthPay(terms: Terms, data: MonthData): MonthPay {
  const hours = sumHours(data.days, terms.hoursPerDay);
  const { markedDays: _marked, ...summed } = hours;
  const pay = shiftPay({
    ...summed,
    mode: terms.mode,
    salary: terms.salary,
    standardDays: terms.standardDays,
    hoursPerDay: terms.hoursPerDay,
    allowance: terms.allowance,
    factors: terms.factors,
  });
  return { hours, pay };
}

/** Tháng chứa thời điểm `ms` theo giờ máy: `2026-11`. */
export function monthOf(ms: number): string {
  const date = new Date(ms);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonth(key: string, delta: number): string {
  const [year = 0, month = 1] = key.split('-').map(Number);
  const index = year * 12 + (month - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** `2026-11` → `11/2026`. */
export function monthLabel(key: string): string {
  const [year, month] = key.split('-');
  return `${month}/${year}`;
}

export function daysInMonth(key: string): number {
  const [year = 0, month = 1] = key.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

/** Thứ trong tuần của một ngày, tuần bắt đầu từ thứ Hai: 0 = thứ Hai, 6 = Chủ nhật. */
export function weekdayOf(key: string, day: number): number {
  const [year = 0, month = 1] = key.split('-').map(Number);
  return (new Date(year, month - 1, day).getDay() + 6) % 7;
}

/** Lưới lịch tháng, tuần bắt đầu từ thứ Hai: `null` là ô trống trước ngày 1 và sau ngày cuối. */
export function calendarWeeks(key: string): (number | null)[][] {
  const cells: (number | null)[] = Array.from({ length: weekdayOf(key, 1) }, () => null);
  for (let day = 1; day <= daysInMonth(key); day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Ca gợi ý khi chấm một ngày chưa chấm: Chủ nhật là ngày nghỉ hằng tuần, ca theo ngày chấm gần nhất trước đó. */
export function suggestedEntry(data: MonthData, key: string, day: number): DayEntry {
  let shift: DayEntry['shift'] = 'day';
  for (let earlier = day - 1; earlier >= 1; earlier -= 1) {
    const entry = data.days[String(earlier)];
    if (entry && entry.shift !== 'off') {
      shift = entry.shift;
      break;
    }
  }
  const kind: DayKind = weekdayOf(key, day) === 6 ? 'rest' : 'normal';
  return { shift, kind, overtime: 0 };
}
