import { runVectors } from '@/test/vectors';

import {
  calcGiaHandmade,
  calcMaterialLine,
  compatibleUnits,
  type GiaHandmadeInput,
  type MaterialLineInput,
  UNITS,
} from './calc';

// AC 1, AC 2, AC 3: ví dụ tính tay của US-07 trong spec/test-vectors.json. Nhóm có hai dạng vector: cả sản
// phẩm (`materials`) và một dòng vật tư (`packPrice`).
runVectors<GiaHandmadeInput | MaterialLineInput>('US-07_gia_handmade', (input) =>
  'packPrice' in input ? calcMaterialLine(input) : calcGiaHandmade(input),
);

const CANDLE: GiaHandmadeInput = {
  materials: [24000, 30000, 18000, 5000],
  laborMinutes: 20,
  laborRatePerHour: 60000,
  overheadRate: 0.1,
  wholesaleFactor: 1.5,
  retailFactor: 2,
};

describe('calcMaterialLine: chi phí một dòng vật tư (AC 3, AC 4)', () => {
  it('quy đổi g và kg theo cả hai chiều', () => {
    expect(calcMaterialLine({ packPrice: 120000, packSize: 1000, packUnit: 'g', used: 0.2, usedUnit: 'kg' }).lineCost).toBe(24000);
    expect(calcMaterialLine({ packPrice: 120000, packSize: 0.5, packUnit: 'kg', used: 100, usedUnit: 'g' }).lineCost).toBe(24000);
  });

  it('quy đổi ml và l', () => {
    expect(calcMaterialLine({ packPrice: 200000, packSize: 100, packUnit: 'ml', used: 15, usedUnit: 'ml' }).lineCost).toBe(30000);
    expect(calcMaterialLine({ packPrice: 90000, packSize: 1.5, packUnit: 'l', used: 300, usedUnit: 'ml' }).lineCost).toBe(18000);
  });

  it('cái và mét không quy đổi; dùng một phần của gói', () => {
    expect(calcMaterialLine({ packPrice: 180000, packSize: 10, packUnit: 'cai', used: 1, usedUnit: 'cai' }).lineCost).toBe(18000);
    expect(calcMaterialLine({ packPrice: 50000, packSize: 20, packUnit: 'm', used: 1.5, usedUnit: 'm' }).lineCost).toBe(3750);
  });

  it('làm tròn đến 1 đ gần nhất', () => {
    expect(calcMaterialLine({ packPrice: 10000, packSize: 3, packUnit: 'cai', used: 1, usedUnit: 'cai' }).lineCost).toBe(3333);
    expect(calcMaterialLine({ packPrice: 20000, packSize: 3, packUnit: 'cai', used: 1, usedUnit: 'cai' }).lineCost).toBe(6667);
  });

  it.each([
    ['g', 'ml'],
    ['kg', 'cai'],
    ['l', 'm'],
    ['cai', 'g'],
  ] as const)('không cho trộn %s với %s trong một dòng', (packUnit, usedUnit) => {
    const result = calcMaterialLine({ packPrice: 100000, packSize: 1, packUnit, used: 1, usedUnit });
    expect(result).toEqual({ lineCost: null, error: 'UNIT_MISMATCH' });
  });

  it('gói rỗng thì chưa tính được', () => {
    expect(calcMaterialLine({ packPrice: 100000, packSize: 0, packUnit: 'g', used: 10, usedUnit: 'g' })).toEqual({ lineCost: null, error: 'EMPTY_PACK' });
  });

  it('chưa nhập lượng dùng thì chi phí 0', () => {
    expect(calcMaterialLine({ packPrice: 100000, packSize: 1, packUnit: 'kg', used: 0, usedUnit: 'g' }).lineCost).toBe(0);
  });

  it('chỉ g với kg và ml với l đổi được cho nhau', () => {
    expect(compatibleUnits('g')).toEqual(['g', 'kg']);
    expect(compatibleUnits('l')).toEqual(['ml', 'l']);
    expect(compatibleUnits('cai')).toEqual(['cai']);
    expect(compatibleUnits('m')).toEqual(['m']);
    expect(UNITS).toEqual(['g', 'kg', 'ml', 'l', 'cai', 'm']);
  });
});

describe('calcGiaHandmade (AC 1, AC 2)', () => {
  it('trả từng dòng để màn hình hiện', () => {
    expect(calcGiaHandmade(CANDLE)).toEqual({
      materialTotal: 77000,
      labor: 20000,
      overhead: 9700,
      unitCost: 106700,
      wholesalePrice: 160000,
      retailPrice: 213000,
      wholesaleProfit: 53300,
      wholesaleMarginPercent: 33.3,
      retailProfit: 106300,
      retailMarginPercent: 49.9,
    });
  });

  it('chưa có vật tư và công thì mọi số là 0, chưa có biên lãi', () => {
    const result = calcGiaHandmade({ ...CANDLE, materials: [], laborMinutes: 0 });
    expect(result).toMatchObject({ unitCost: 0, wholesalePrice: 0, retailPrice: 0, wholesaleMarginPercent: null, retailMarginPercent: null });
  });

  it('công làm làm tròn đến 1 đ: 7 phút ở 50.000 đ mỗi giờ', () => {
    expect(calcGiaHandmade({ ...CANDLE, materials: [], laborMinutes: 7, laborRatePerHour: 50000 }).labor).toBe(5833);
  });

  it('giá làm tròn đến 1.000 đ gần nhất, nửa lên', () => {
    // 1.000 × 1,5 = 1.500 → 2.000; 1.000 × 1,4 = 1.400 → 1.000.
    const base = { ...CANDLE, materials: [1000], laborMinutes: 0, overheadRate: 0 };
    expect(calcGiaHandmade({ ...base, wholesaleFactor: 1.5 }).wholesalePrice).toBe(2000);
    expect(calcGiaHandmade({ ...base, wholesaleFactor: 1.4 }).wholesalePrice).toBe(1000);
  });

  it('hệ số dưới 1 thì lãi âm', () => {
    const result = calcGiaHandmade({ ...CANDLE, wholesaleFactor: 0.8 });
    expect(result.wholesalePrice).toBe(85000);
    expect(result.wholesaleProfit).toBe(-21700);
  });

  it('khi thêm hoặc bớt một dòng thì kết quả đổi theo (AC 5)', () => {
    const more = calcGiaHandmade({ ...CANDLE, materials: [...CANDLE.materials, 10000] });
    expect(more.materialTotal).toBe(87000);
    expect(more.unitCost).toBe(117700);
  });
});

describe('calcGiaHandmade: bất biến', () => {
  const cases: GiaHandmadeInput[] = [];
  for (const materials of [[], [1], [24000, 30000, 18000, 5000], [3333, 6667, 12345]]) {
    for (const laborMinutes of [0, 1, 20, 95]) {
      for (const overheadRate of [0, 0.1, 0.125]) {
        for (const [wholesaleFactor, retailFactor] of [
          [1.5, 2],
          [1.2, 1.75],
          [1, 3],
        ] as const) {
          cases.push({ materials, laborMinutes, laborRatePerHour: 45000, overheadRate, wholesaleFactor, retailFactor });
        }
      }
    }
  }

  it.each(cases.map((input) => [JSON.stringify(input), input] as const))('%s', (_name, input) => {
    const r = calcGiaHandmade(input);
    expect(r.unitCost).toBe(r.materialTotal + r.labor + r.overhead);
    expect(r.wholesaleProfit).toBe(r.wholesalePrice - r.unitCost);
    expect(r.retailProfit).toBe(r.retailPrice - r.unitCost);
    for (const value of [r.materialTotal, r.labor, r.overhead, r.unitCost, r.wholesalePrice, r.retailPrice]) {
      expect(Number.isSafeInteger(value)).toBe(true);
    }
    expect(r.wholesalePrice % 1000).toBe(0);
    expect(r.retailPrice % 1000).toBe(0);
    // Làm tròn đến 1.000 đ gần nhất nên lệch không quá 500 đ so với giá chưa làm tròn.
    expect(Math.abs(r.retailPrice - r.unitCost * input.retailFactor)).toBeLessThanOrEqual(500 + 1e-6);
  });
});
