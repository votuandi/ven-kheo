import { runVectors } from '@/test/vectors';

import { calcGiaVonMon, type GiaVonMonInput } from './calc';

// AC 1, AC 2, AC 3: ví dụ tính tay của US-13 trong spec/test-vectors.json.
runVectors<GiaVonMonInput>('US-13_gia_von_mon', (input) => calcGiaVonMon(input));

const MILK_TEA: GiaVonMonInput = {
  ingredients: [2400, 2700, 500, 2400],
  wasteRate: 0.05,
  packaging: 1800,
  price: 30000,
  channelCommission: 0.25,
  targetCostRatio: 0.3,
};

describe('calcGiaVonMon: giá vốn, tỷ lệ giá vốn và lãi gộp', () => {
  it('hao hụt tính trên nguyên liệu, không tính trên bao bì (AC 1)', () => {
    const result = calcGiaVonMon(MILK_TEA);
    expect(result.ingredientTotal).toBe(8000);
    expect(result.waste).toBe(400);
    expect(result.unitCost).toBe(10200);
    expect(calcGiaVonMon({ ...MILK_TEA, packaging: 0 }).unitCost).toBe(8400);
  });

  it('hao hụt làm tròn đến 1 đ gần nhất', () => {
    expect(calcGiaVonMon({ ...MILK_TEA, ingredients: [1234], packaging: 0 }).waste).toBe(62);
  });

  it('kênh giao đồ ăn: lãi gộp trên phần tiền còn lại sau chiết khấu (AC 2)', () => {
    const result = calcGiaVonMon(MILK_TEA);
    expect(result.channelRevenue).toBe(22500);
    expect(result.grossProfitViaChannel).toBe(12300);
    expect(result.channelCostRatioPercent).toBeCloseTo(45.3, 5);
  });

  it('chưa nhập giá bán thì không có tỷ lệ giá vốn', () => {
    const result = calcGiaVonMon({ ...MILK_TEA, price: 0 });
    expect(result.costRatioPercent).toBeNull();
    expect(result.grossProfit).toBe(-10200);
  });

  it('giá gợi ý làm tròn lên 1.000 đ để tỷ lệ giá vốn không vượt mục tiêu (AC 3)', () => {
    const result = calcGiaVonMon({ ...MILK_TEA, packaging: 1900 });
    // 10.300 ÷ 30% = 34.333 → 35.000.
    expect(result.suggestedPrice).toBe(35000);
    expect(calcGiaVonMon({ ...MILK_TEA, targetCostRatio: 0 }).suggestedPrice).toBeNull();
  });

  it('bất biến: bán đúng giá gợi ý thì tỷ lệ giá vốn không vượt mục tiêu', () => {
    for (let cost = 1; cost < 40000; cost += 997) {
      for (const target of [0.25, 0.3, 0.33, 0.35, 0.4]) {
        const suggested = calcGiaVonMon({ ...MILK_TEA, ingredients: [cost], wasteRate: 0, packaging: 0, targetCostRatio: target }).suggestedPrice;
        expect(suggested).not.toBeNull();
        const ratio = calcGiaVonMon({ ...MILK_TEA, ingredients: [cost], wasteRate: 0, packaging: 0, price: suggested ?? 0 }).costRatioPercent;
        expect(ratio).not.toBeNull();
        expect((ratio ?? 0) / 100).toBeLessThanOrEqual(target + 0.0005);
      }
    }
  });

  it('bất biến: lãi gộp cộng giá vốn bằng giá bán', () => {
    const result = calcGiaVonMon(MILK_TEA);
    expect(result.grossProfit + result.unitCost).toBe(MILK_TEA.price);
    expect(result.grossProfitViaChannel + result.unitCost).toBe(result.channelRevenue);
  });
});
