// Sổ ngày chạy của Tài xế công nghệ: đọc dữ liệu đã lưu, tính từng ngày, biểu đồ 7 ngày, tổng tuần và tháng. Hàm thuần.
import type { DriverDefaults } from '@/core/fee-table';
import type { PreferenceValue } from '@/core/preferences';

import { averageProfit, driverDay, fuelCostOf, type DriverDay } from './calc';
import { CHART_DAYS, type DayApp, type DayEntry, type Days, type RideApp, type Vehicle } from './schema';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const money = (value: unknown, fallback = 0) => (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : fallback);
const quantity = (value: unknown, max: number) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max ? value : null);
const rate = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value < 1 ? value : fallback);

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Giới hạn đọc lại số km và số giờ của một ngày, để dữ liệu hỏng không làm lệch tổng. */
const MAX_KM = 5000;
const MAX_HOURS = 24;

export function defaultVehicle(defaults: DriverDefaults): Vehicle {
  return { litersPer100Km: defaults.litersPer100Km, fuelPrice: defaults.fuelPrice, costPerKm: defaults.costPerKm };
}

/** Thông số xe đã lưu; chưa lưu hoặc hỏng một số thì lấy số mặc định của tệp cấu hình. */
export function readVehicle(value: unknown, fallback: Vehicle): Vehicle {
  const raw = isObject(value) ? value : {};
  return {
    litersPer100Km: quantity(raw.litersPer100Km, 100) ?? fallback.litersPer100Km,
    fuelPrice: money(raw.fuelPrice, fallback.fuelPrice),
    costPerKm: money(raw.costPerKm, fallback.costPerKm),
  };
}

/** Mã của app đầu tiên tạo sẵn khi chưa lưu app nào. */
export const FIRST_APP_ID = 'app-1';

/**
 * Các app đã lưu, giữ thứ tự. Chưa có app nào thì tạo sẵn một app tên `firstName` với mức chiết khấu mặc định,
 * để ngày đầu chỉ cần nhập doanh thu.
 */
export function readApps(value: PreferenceValue | undefined, firstName: string, defaultRate: number): RideApp[] {
  const apps: RideApp[] = [];
  if (Array.isArray(value)) {
    for (const raw of value) {
      if (!isObject(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string' || apps.some((app) => app.id === raw.id)) continue;
      apps.push({ id: raw.id, name: raw.name, commissionRate: rate(raw.commissionRate, defaultRate) });
    }
  }
  return apps.length > 0 ? apps : [{ id: FIRST_APP_ID, name: firstName, commissionRate: defaultRate }];
}

/**
 * Mã cho app mới, không trùng mã đã dùng: app hiện có và app đã bỏ mà ngày cũ còn doanh thu, để app mới không nhận
 * nhầm doanh thu của app cũ.
 */
export function nextAppId(usedIds: readonly string[]): string {
  let n = 1;
  while (usedIds.includes(`app-${n}`)) n += 1;
  return `app-${n}`;
}

/** Mã app xuất hiện trong sổ ngày chạy. */
export function appIdsOf(days: Days): string[] {
  const ids = new Set<string>();
  for (const entry of Object.values(days)) for (const app of entry.apps) ids.add(app.app);
  return [...ids];
}

function parseDayApp(value: unknown): DayApp | null {
  if (!isObject(value) || typeof value.app !== 'string' || typeof value.name !== 'string') return null;
  return { app: value.app, name: value.name, revenue: money(value.revenue), commissionRate: rate(value.commissionRate, 0) };
}

function parseDay(value: unknown, fallbackVehicle: Vehicle): DayEntry | null {
  if (!isObject(value) || !Array.isArray(value.apps)) return null;
  const apps = value.apps.map(parseDayApp).filter((app): app is DayApp => app !== null);
  return {
    apps,
    km: quantity(value.km, MAX_KM),
    hours: quantity(value.hours, MAX_HOURS),
    otherCosts: money(value.otherCosts),
    vehicle: readVehicle(value.vehicle, fallbackVehicle),
  };
}

/** Sổ ngày chạy đã lưu; ngày hỏng thì bỏ. */
export function readDays(value: PreferenceValue | undefined, fallbackVehicle: Vehicle): Days {
  if (!isObject(value)) return {};
  const days: Record<string, DayEntry> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!DAY_KEY.test(key)) continue;
    const day = parseDay(raw, fallbackVehicle);
    if (day) days[key] = day;
  }
  return days;
}

/** Ghi hoặc xóa (`null`) một ngày, trả sổ mới. */
export function setDayEntry(days: Days, key: string, entry: DayEntry | null): Days {
  const { [key]: _old, ...rest } = days;
  return entry ? { ...rest, [key]: entry } : rest;
}

/** Lãi thật của một ngày đã ghi, theo thông số xe và mức chiết khấu lúc lưu. */
export function dayResult(entry: DayEntry): DriverDay {
  return driverDay({
    apps: entry.apps,
    km: entry.km,
    hours: entry.hours,
    fuel: entry.km !== null ? fuelCostOf(entry.km, entry.vehicle) : 0,
    depreciationPerKm: entry.vehicle.costPerKm,
    otherCosts: entry.otherCosts,
  });
}

/** Ngày chứa thời điểm `ms` theo giờ máy: `2026-12-11`. */
export function dayOf(ms: number): string {
  return keyOf(new Date(ms));
}

function keyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dateOf(key: string): Date {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function shiftDay(key: string, delta: number): string {
  const date = dateOf(key);
  date.setDate(date.getDate() + delta);
  return keyOf(date);
}

/** Thứ trong tuần, tuần bắt đầu từ thứ Hai: 0 = thứ Hai, 6 = Chủ nhật. */
export function weekdayOf(key: string): number {
  return (dateOf(key).getDay() + 6) % 7;
}

/** `2026-12-01` → `1/12`. */
export function dayLabel(key: string): string {
  const date = dateOf(key);
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

export type ChartDay = { key: string; profit: number | null };

export type Chart = { days: ChartDay[]; average: number | null };

/** Lãi thật 7 ngày kết thúc ở ngày `endKey` (AC 3). Đường trung bình tính trên các ngày có ghi. */
export function chartOf(days: Days, endKey: string): Chart {
  const items: ChartDay[] = [];
  for (let offset = CHART_DAYS - 1; offset >= 0; offset -= 1) {
    const key = shiftDay(endKey, -offset);
    const entry = days[key];
    items.push({ key, profit: entry ? dayResult(entry).profit : null });
  }
  const recorded = items.flatMap((item) => (item.profit === null ? [] : [item.profit]));
  return { days: items, average: averageProfit(recorded) };
}

export type PeriodTotal = { profit: number; revenue: number; days: number };

function totalOf(days: Days, keys: (key: string) => boolean): PeriodTotal {
  const total: PeriodTotal = { profit: 0, revenue: 0, days: 0 };
  for (const [key, entry] of Object.entries(days)) {
    if (!keys(key)) continue;
    const result = dayResult(entry);
    total.profit += result.profit;
    total.revenue += result.revenue;
    total.days += 1;
  }
  return total;
}

/** Tổng lãi thật tuần (thứ Hai đến Chủ nhật) và tháng chứa ngày `key`. */
export function periodTotals(days: Days, key: string): { week: PeriodTotal; month: PeriodTotal } {
  const monday = shiftDay(key, -weekdayOf(key));
  const sunday = shiftDay(monday, 6);
  const month = key.slice(0, 7);
  return {
    week: totalOf(days, (day) => day >= monday && day <= sunday),
    month: totalOf(days, (day) => day.startsWith(month)),
  };
}
