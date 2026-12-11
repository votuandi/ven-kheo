import { appIdsOf, chartOf, dayLabel, dayResult, nextAppId, periodTotals, readApps, readDays, readVehicle, setDayEntry, shiftDay, weekdayOf } from './ledger';
import type { DayEntry, Vehicle } from './schema';

const VEHICLE: Vehicle = { litersPer100Km: 2.2, fuelPrice: 20830, costPerKm: 350 };

const JOURNEY: DayEntry = {
  apps: [{ app: 'app-1', name: 'App 1', revenue: 620000, commissionRate: 0.25 }],
  km: 120,
  hours: 9,
  otherCosts: 40000,
  vehicle: VEHICLE,
};

const withProfit = (profit: number): DayEntry => ({ ...JOURNEY, km: null, hours: null, otherCosts: 0, apps: [{ app: 'app-1', name: 'App 1', revenue: profit, commissionRate: 0 }] });

describe('dayResult', () => {
  it('AC 1: ngày trong journey có xăng 55.000 đ tính từ thông số xe và lãi thật 328.000 đ', () => {
    expect(dayResult(JOURNEY)).toMatchObject({ commission: 155000, fuel: 55000, depreciation: 42000, profit: 328000, profitPerHour: 36400, profitPerKm: 2700 });
  });

  it('dùng thông số xe lúc lưu, không phải thông số hiện tại', () => {
    expect(dayResult({ ...JOURNEY, vehicle: { ...VEHICLE, costPerKm: 0 } }).profit).toBe(370000);
  });
});

describe('đọc dữ liệu đã lưu', () => {
  it('thông số xe hỏng hay thiếu thì lấy số mặc định', () => {
    expect(readVehicle(undefined, VEHICLE)).toEqual(VEHICLE);
    expect(readVehicle({ litersPer100Km: 3, fuelPrice: -1 }, VEHICLE)).toEqual({ ...VEHICLE, litersPer100Km: 3 });
  });

  it('chưa có app nào thì tạo sẵn một app với mức chiết khấu mặc định', () => {
    expect(readApps(undefined, 'App 1', 0.25)).toEqual([{ id: 'app-1', name: 'App 1', commissionRate: 0.25 }]);
    const apps = readApps(
      [
        { id: 'a', name: 'Xe máy', commissionRate: 0.2 },
        { id: 'a', name: 'trùng', commissionRate: 0.1 },
        { id: 'b', name: 'Giao hàng', commissionRate: 2 },
      ],
      'App 1',
      0.25,
    );
    expect(apps).toEqual([
      { id: 'a', name: 'Xe máy', commissionRate: 0.2 },
      { id: 'b', name: 'Giao hàng', commissionRate: 0.25 },
    ]);
    expect(nextAppId(apps.map((app) => app.id))).toBe('app-1');
    expect(nextAppId(['app-1', 'app-3'])).toBe('app-2');
    // App 2 đã bỏ nhưng ngày cũ còn doanh thu của nó.
    expect(nextAppId(['app-1', ...appIdsOf({ '2026-12-01': { ...JOURNEY, apps: [{ app: 'app-2', name: 'Cũ', revenue: 1, commissionRate: 0 }] } })])).toBe('app-3');
  });

  it('ngày hỏng thì bỏ, ngày thiếu km giữ km là null', () => {
    const days = readDays({ '2026-12-11': { ...JOURNEY, km: null }, 'hôm qua': JOURNEY, '2026-12-10': { apps: 'x' } }, VEHICLE);
    expect(Object.keys(days)).toEqual(['2026-12-11']);
    expect(days['2026-12-11']?.km).toBeNull();
  });

  it('ghi rồi xóa một ngày', () => {
    const days = setDayEntry({}, '2026-12-11', JOURNEY);
    expect(days['2026-12-11']).toEqual(JOURNEY);
    expect(setDayEntry(days, '2026-12-11', null)).toEqual({});
  });
});

describe('lịch', () => {
  it('đổi ngày qua tháng, qua năm; thứ trong tuần bắt đầu thứ Hai', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
    expect(weekdayOf('2026-12-14')).toBe(0);
    expect(weekdayOf('2026-12-13')).toBe(6);
    expect(dayLabel('2026-12-01')).toBe('1/12');
  });
});

describe('AC 3: biểu đồ 7 ngày', () => {
  it('7 ngày kết thúc ở ngày đang xem; trung bình chỉ tính ngày có ghi', () => {
    const days = { '2026-12-05': withProfit(1000000), '2026-12-06': withProfit(300000), '2026-12-09': withProfit(374000), '2026-12-11': JOURNEY };
    const chart = chartOf(days, '2026-12-11');
    expect(chart.days.map((d) => d.key)).toEqual(['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']);
    expect(chart.days.map((d) => d.profit)).toEqual([1000000, 300000, null, null, 374000, null, 328000]);
    expect(chartOf(days, '2026-12-12').average).toBe(334000);
    expect(chartOf({}, '2026-12-11').average).toBeNull();
  });
});

describe('tổng tuần và tháng', () => {
  it('tuần từ thứ Hai đến Chủ nhật, tháng theo lịch', () => {
    const days = { '2026-11-30': withProfit(100000), '2026-12-06': withProfit(200000), '2026-12-07': withProfit(300000), '2026-12-11': JOURNEY };
    const totals = periodTotals(days, '2026-12-11');
    expect(totals.week).toEqual({ profit: 628000, revenue: 920000, days: 2 });
    expect(totals.month).toEqual({ profit: 828000, revenue: 1120000, days: 3 });
    expect(periodTotals(days, '2026-12-06').week).toEqual({ profit: 300000, revenue: 300000, days: 2 });
  });
});
