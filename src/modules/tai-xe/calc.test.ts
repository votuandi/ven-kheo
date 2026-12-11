import { runVectors } from '@/test/vectors';

import { averageProfit, commissionOf, depreciationOf, driverDay, fuelCostOf, type DriverDayInput } from './calc';

/** Vector của US-22: một app, chi phí xăng đã tính sẵn. */
type VectorInput = {
  revenue: number;
  commissionRate: number;
  km: number;
  hours: number;
  fuel: number;
  depreciationPerKm: number;
  otherCosts: number;
};

const fromVector = (v: VectorInput): DriverDayInput => ({
  apps: [{ revenue: v.revenue, commissionRate: v.commissionRate }],
  km: v.km,
  hours: v.hours,
  fuel: v.fuel,
  depreciationPerKm: v.depreciationPerKm,
  otherCosts: v.otherCosts,
});

// AC 1: ví dụ tính tay của US-22 trong spec/test-vectors.json.
runVectors<VectorInput>('US-22_tai_xe', (input) => driverDay(fromVector(input)));

const JOURNEY: DriverDayInput = {
  apps: [{ revenue: 620000, commissionRate: 0.25 }],
  km: 120,
  hours: 9,
  fuel: 55000,
  depreciationPerKm: 350,
  otherCosts: 40000,
};

describe('driverDay', () => {
  it('AC 1: lãi thật 328.000 đ, 36.400 đ mỗi giờ, 2.700 đ mỗi km', () => {
    expect(driverDay(JOURNEY)).toEqual({
      revenue: 620000,
      commission: 155000,
      fuel: 55000,
      depreciation: 42000,
      otherCosts: 40000,
      profit: 328000,
      profitPerHour: 36400,
      profitPerKm: 2700,
    });
  });

  it('AC 2: nhiều app trong một ngày, mỗi app một mức chiết khấu', () => {
    const result = driverDay({
      ...JOURNEY,
      apps: [
        { revenue: 400000, commissionRate: 0.25 },
        { revenue: 220000, commissionRate: 0.2 },
      ],
    });
    // 100.000 + 44.000
    expect(result.commission).toBe(144000);
    expect(result.revenue).toBe(620000);
    expect(result.profit).toBe(620000 - 144000 - 55000 - 42000 - 40000);
  });

  it('AC 4: chưa nhập số km thì vẫn tính lãi ngày, không có chỉ số mỗi km, không trừ xăng và khấu hao', () => {
    const result = driverDay({ ...JOURNEY, km: null, fuel: 55000 });
    expect(result.profitPerKm).toBeNull();
    expect(result.fuel).toBe(0);
    expect(result.depreciation).toBe(0);
    expect(result.profit).toBe(620000 - 155000 - 40000);
    expect(result.profitPerHour).toBe(47200);
  });

  it('số giờ bằng 0 hoặc chưa nhập thì không có chỉ số mỗi giờ', () => {
    expect(driverDay({ ...JOURNEY, hours: null }).profitPerHour).toBeNull();
    expect(driverDay({ ...JOURNEY, hours: 0 }).profitPerHour).toBeNull();
    expect(driverDay({ ...JOURNEY, km: 0 }).profitPerKm).toBeNull();
  });

  it('lỗ thì lãi âm, mỗi giờ làm tròn xuống theo trục số', () => {
    const result = driverDay({ ...JOURNEY, otherCosts: 400000 });
    expect(result.profit).toBe(-32000);
    // -3.555,5… → -3.600
    expect(result.profitPerHour).toBe(-3600);
  });

  it('bất biến: lãi cộng mọi khoản trừ bằng đúng doanh thu', () => {
    const cases: DriverDayInput[] = [
      JOURNEY,
      { ...JOURNEY, apps: [{ revenue: 333333, commissionRate: 0.275 }, { revenue: 77777, commissionRate: 0.1 }], km: 87.5, depreciationPerKm: 333 },
      { ...JOURNEY, apps: [], km: null },
    ];
    for (const input of cases) {
      const r = driverDay(input);
      expect(r.profit + r.commission + r.fuel + r.depreciation + r.otherCosts).toBe(r.revenue);
      for (const value of [r.profit, r.commission, r.fuel, r.depreciation]) expect(Number.isSafeInteger(value)).toBe(true);
    }
  });

  it('bất biến: mỗi giờ nhân số giờ không vượt lãi, và kém lãi chưa tới 100 đ mỗi giờ', () => {
    for (const hours of [1, 3, 7, 8.5, 9, 11.25]) {
      const r = driverDay({ ...JOURNEY, hours });
      const perHour = r.profitPerHour ?? 0;
      expect(perHour % 100).toBe(0);
      expect(perHour * hours).toBeLessThanOrEqual(r.profit);
      expect((perHour + 100) * hours).toBeGreaterThan(r.profit);
    }
  });
});

describe('các khoản trừ', () => {
  it('chiết khấu làm tròn đến 1 đ', () => {
    expect(commissionOf(620000, 0.25)).toBe(155000);
    expect(commissionOf(33333, 0.275)).toBe(9167);
  });

  it('xăng theo mức tiêu hao và giá xăng, làm tròn đến 100 đ: 120 km × 2,2 lít mỗi 100 km × 20.830 đ', () => {
    // 2,64 lít × 20.830 = 54.991,2 đ
    expect(fuelCostOf(120, { litersPer100Km: 2.2, fuelPrice: 20830 })).toBe(55000);
    expect(fuelCostOf(0, { litersPer100Km: 2.2, fuelPrice: 20830 })).toBe(0);
  });

  it('khấu hao, bảo dưỡng theo km, làm tròn đến 1 đ', () => {
    expect(depreciationOf(120, 350)).toBe(42000);
    expect(depreciationOf(10.5, 333)).toBe(3497);
  });
});

describe('averageProfit', () => {
  it('trung bình các ngày có ghi, làm tròn đến 1 đ; chưa có ngày nào thì null', () => {
    expect(averageProfit([300000, 328000, 374000])).toBe(334000);
    expect(averageProfit([100000, 100001])).toBe(100001);
    expect(averageProfit([])).toBeNull();
  });
});
