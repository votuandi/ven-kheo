import { runVectors } from '@/test/vectors';

import { calcNhapHang, splitByShares, type NhapHangInput } from './calc';

/** Vector của US-14 là một lô một mặt hàng, không đo kích thước, không chi phí khác. */
type VectorInput = {
  quantity: number;
  unitPriceCny: number;
  exchangeRate: number;
  buyingFeeRate: number;
  domesticShippingCny: number;
  weightKg: number;
  shippingPerKg: number;
};

const fromVector = (v: VectorInput): NhapHangInput => ({
  items: [{ quantity: v.quantity, unitPriceCny: v.unitPriceCny, weightKg: 0 }],
  exchangeRate: v.exchangeRate,
  buyingFeeRate: v.buyingFeeRate,
  domesticShippingCny: v.domesticShippingCny,
  weightKg: v.weightKg,
  dimensionsCm: null,
  volumetricDivisor: 6000,
  shippingPerKg: v.shippingPerKg,
  otherCosts: 0,
  allocation: 'value',
});

// AC 1, AC 2: ví dụ tính tay của US-14 trong spec/test-vectors.json.
runVectors<VectorInput>('US-14_nhap_hang', (input) => {
  const result = calcNhapHang(fromVector(input));
  return { ...result, unitCost: result.items[0]?.unitCost };
});

const SHIRTS: NhapHangInput = fromVector({
  quantity: 50,
  unitPriceCny: 25,
  exchangeRate: 3650,
  buyingFeeRate: 0.03,
  domesticShippingCny: 30,
  weightKg: 12,
  shippingPerKg: 28000,
});

describe('calcNhapHang: chi phí một lô', () => {
  it('giá vốn mỗi cái làm tròn lên 100 đ (AC 2)', () => {
    expect(calcNhapHang({ ...SHIRTS, otherCosts: 1 }).items[0]?.unitCost).toBe(102900);
    // 5.145.000 / 50 = 102.900 chẵn thì giữ nguyên.
    expect(calcNhapHang({ ...SHIRTS, otherCosts: 125 }).items[0]?.unitCost).toBe(102900);
    expect(calcNhapHang({ ...SHIRTS, otherCosts: 126 }).items[0]?.unitCost).toBe(103000);
  });

  it('so với giá tệ × tỷ giá: chênh mỗi cái và phần trăm như mockup', () => {
    const item = calcNhapHang(SHIRTS).items[0];
    expect(item?.naiveUnitCost).toBe(91250);
    expect(item?.extraPerUnit).toBe(11650);
    expect(item?.extraPercent).toBeCloseTo(12.8, 5);
  });

  it('chi phí khác cộng vào tổng lô', () => {
    expect(calcNhapHang({ ...SHIRTS, otherCosts: 200000 }).total).toBe(5344875);
  });

  it('giá tệ có phần lẻ: tiền hàng làm tròn đến 1 đ', () => {
    const result = calcNhapHang({ ...SHIRTS, items: [{ quantity: 3, unitPriceCny: 12.35, weightKg: 0 }] });
    expect(result.goods).toBe(135233); // 3 × 12,35 × 3.650 = 135.232,5
  });

  it('chưa có số lượng thì chưa có giá vốn mỗi cái', () => {
    const result = calcNhapHang({ ...SHIRTS, items: [{ quantity: 0, unitPriceCny: 25, weightKg: 0 }] });
    expect(result.items[0]?.unitCost).toBeNull();
  });
});

describe('calcNhapHang: cân quy đổi theo thể tích (AC 3)', () => {
  it('cân quy đổi lớn hơn cân thật thì tính cước theo cân quy đổi', () => {
    // 60 × 50 × 40 / 6000 = 20 kg > 12 kg.
    const result = calcNhapHang({ ...SHIRTS, dimensionsCm: { length: 60, width: 50, height: 40 } });
    expect(result.volumetricWeightKg).toBe(20);
    expect(result.usesVolumetric).toBe(true);
    expect(result.chargeableWeightKg).toBe(20);
    expect(result.internationalShipping).toBe(560000);
  });

  it('cân quy đổi nhỏ hơn cân thật thì giữ cân thật', () => {
    const result = calcNhapHang({ ...SHIRTS, dimensionsCm: { length: 40, width: 30, height: 20 } });
    expect(result.volumetricWeightKg).toBe(4);
    expect(result.usesVolumetric).toBe(false);
    expect(result.chargeableWeightKg).toBe(12);
    expect(result.internationalShipping).toBe(336000);
  });

  it('cân quy đổi làm tròn lên 0,01 kg', () => {
    // 55 × 45 × 35 / 6000 = 14,4375 kg.
    expect(calcNhapHang({ ...SHIRTS, dimensionsCm: { length: 55, width: 45, height: 35 } }).volumetricWeightKg).toBe(14.44);
  });

  it('hệ số quy đổi lấy từ đầu vào', () => {
    expect(calcNhapHang({ ...SHIRTS, dimensionsCm: { length: 60, width: 50, height: 40 }, volumetricDivisor: 5000 }).volumetricWeightKg).toBe(24);
  });

  it('thiếu một kích thước thì không có cân quy đổi', () => {
    const result = calcNhapHang({ ...SHIRTS, dimensionsCm: { length: 60, width: 0, height: 40 } });
    expect(result.volumetricWeightKg).toBeNull();
    expect(result.usesVolumetric).toBe(false);
  });
});

const TWO_ITEMS: NhapHangInput = {
  ...SHIRTS,
  items: [
    { quantity: 50, unitPriceCny: 25, weightKg: 10 },
    { quantity: 20, unitPriceCny: 60, weightKg: 2 },
  ],
};

describe('calcNhapHang: lô nhiều mặt hàng (AC 4)', () => {
  it('chia theo giá trị: chi phí chung theo tỷ lệ tiền hàng', () => {
    const result = calcNhapHang(TWO_ITEMS);
    // Tiền hàng 4.562.500 và 4.380.000; chi phí chung 109.500 + 336.000 = 445.500.
    expect(result.items.map((item) => item.goods)).toEqual([4562500, 4380000]);
    expect(result.items.map((item) => item.sharedCost)).toEqual([227296, 218204]);
  });

  it('chia theo cân nặng: chi phí chung theo cân từng mặt hàng', () => {
    const result = calcNhapHang({ ...TWO_ITEMS, allocation: 'weight' });
    expect(result.items.map((item) => item.sharedCost)).toEqual([371250, 74250]);
    expect(result.allocationReady).toBe(true);
  });

  it('phí mua hộ luôn theo tiền hàng của từng mặt hàng', () => {
    const byValue = calcNhapHang(TWO_ITEMS);
    const byWeight = calcNhapHang({ ...TWO_ITEMS, allocation: 'weight' });
    expect(byValue.items.map((item) => item.buyingFee)).toEqual([136875, 131400]);
    expect(byWeight.items.map((item) => item.buyingFee)).toEqual([136875, 131400]);
  });

  it('chia theo cân nặng mà có mặt hàng chưa nhập cân thì chưa chia được', () => {
    const result = calcNhapHang({ ...TWO_ITEMS, allocation: 'weight', items: [TWO_ITEMS.items[0]!, { ...TWO_ITEMS.items[1]!, weightKg: 0 }] });
    expect(result.allocationReady).toBe(false);
    expect(result.items.every((item) => item.unitCost === null)).toBe(true);
  });

  it('bất biến: tổng phần chia của các mặt hàng bằng đúng tổng lô, ở cả hai cách chia', () => {
    const lots: NhapHangInput[] = [];
    for (let seed = 1; seed <= 40; seed += 1) {
      const items = Array.from({ length: (seed % 4) + 2 }, (_, i) => ({
        quantity: ((seed * 7 + i * 13) % 90) + 1,
        unitPriceCny: (((seed * 31 + i * 17) % 4000) + 1) / 100,
        weightKg: (((seed * 11 + i * 5) % 900) + 1) / 100,
      }));
      lots.push({ ...SHIRTS, items, domesticShippingCny: (seed * 3) / 10, otherCosts: seed * 1001, buyingFeeRate: (seed % 7) / 100 });
    }
    for (const lot of lots) {
      for (const allocation of ['value', 'weight'] as const) {
        const result = calcNhapHang({ ...lot, allocation });
        const sum = result.items.reduce((acc, item) => acc + item.total, 0);
        expect(sum).toBe(result.total);
        for (const [i, item] of result.items.entries()) {
          // Làm tròn lên nên giá vốn × số lượng không thấp hơn phần chia.
          expect((item.unitCost ?? 0) * lot.items[i]!.quantity).toBeGreaterThanOrEqual(item.total);
        }
      }
    }
  });
});

describe('splitByShares', () => {
  it('chia số nguyên đồng, tổng giữ nguyên, phần dư cho phần lẻ lớn nhất', () => {
    expect(splitByShares(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(splitByShares(10, [1, 2])).toEqual([3, 7]);
    expect(splitByShares(0, [1, 2])).toEqual([0, 0]);
  });
});
