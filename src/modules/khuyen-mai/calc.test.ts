import { runVectors } from '@/test/vectors';

import { calcKhuyenMai, clampDiscount, type KhuyenMaiInput } from './calc';

// AC 1, AC 2, AC 3: mọi ví dụ tính tay của US-05 trong spec/test-vectors.json.
runVectors<KhuyenMaiInput>('US-05_khuyen_mai', calcKhuyenMai);

const BASE: Omit<KhuyenMaiInput, 'discount'> = {
  price: 150000,
  cost: 70000,
  percentFees: 0.1,
  fixedFee: 3000,
  adsPerOrder: 12000,
  packaging: 3000,
};

describe('calcKhuyenMai: giảm % (AC 1, AC 2)', () => {
  it('trả lãi và biên lãi trước giảm để so sánh', () => {
    const result = calcKhuyenMai({ ...BASE, discount: { type: 'percent', value: 0.2 } });
    expect(result.priceBefore).toBe(150000);
    expect(result.marginBeforePercent).toBe(31.3);
    expect(result.isLoss).toBe(false);
  });

  it('không giảm thì lãi sau bằng lãi trước và hệ số đơn là 1', () => {
    const result = calcKhuyenMai({ ...BASE, discount: { type: 'percent', value: 0 } });
    expect(result.profitAfter).toBe(result.profitBefore);
    expect(result.orderMultiplier).toBe(1);
  });
});

describe('calcKhuyenMai: giảm tiền', () => {
  it('giảm 30.000 đ ra cùng kết quả với giảm 20%', () => {
    const byAmount = calcKhuyenMai({ ...BASE, discount: { type: 'amount', value: 30000 } });
    const byPercent = calcKhuyenMai({ ...BASE, discount: { type: 'percent', value: 0.2 } });
    expect(byAmount).toEqual(byPercent);
    expect(byAmount.priceAfter).toBe(120000);
  });

  it('mức giảm tối đa bằng tiền khớp với mức giảm tối đa theo phần trăm', () => {
    const result = calcKhuyenMai({ ...BASE, discount: { type: 'amount', value: 0 } });
    // 150.000 − 88.000 ÷ 0,9 = 52.222,2… → làm tròn xuống 52.222 đ.
    expect(result.maxDiscountAmount).toBe(52222);
  });
});

describe('calcKhuyenMai: mua X tặng Y (AC 3)', () => {
  it('doanh thu X × giá, giá vốn (X + Y) × giá vốn, phí cố định một lần', () => {
    const result = calcKhuyenMai({ ...BASE, discount: { type: 'buyXgetY', x: 2, y: 1 } });
    expect(result.priceAfter).toBe(300000);
    expect(result.orderProfit).toBe(42000);
    expect(result.profitAfter).toBe(42000);
    // Mỗi đơn tặng lãi 42.000 so với 47.000: cần bán gấp 47 ÷ 42 = 1,119… → làm tròn lên 1,12.
    expect(result.orderMultiplier).toBe(1.12);
  });
});

describe('calcKhuyenMai: vượt mức tối đa (AC 4)', () => {
  it('giảm 40% thì lỗ, không có hệ số đơn', () => {
    const result = calcKhuyenMai({ ...BASE, discount: { type: 'percent', value: 0.4 } });
    // 90.000 − 70.000 − 9.000 − 18.000 = −7.000.
    expect(result.profitAfter).toBe(-7000);
    expect(result.isLoss).toBe(true);
    expect(result.orderMultiplier).toBeNull();
  });

  it('lãi sau bằng 0 cũng không có hệ số đơn', () => {
    const result = calcKhuyenMai({ ...BASE, price: 100000, cost: 82000, percentFees: 0, discount: { type: 'percent', value: 0 } });
    expect(result.profitAfter).toBe(0);
    expect(Object.is(result.profitAfter, 0)).toBe(true);
    expect(result.orderMultiplier).toBeNull();
  });

  it('đã lỗ trước giảm thì mức giảm tối đa là 0', () => {
    const result = calcKhuyenMai({ ...BASE, price: 80000, discount: { type: 'percent', value: 0 } });
    expect(result.profitBefore).toBeLessThan(0);
    expect(result.maxDiscountPercent).toBe(0);
    expect(result.maxDiscountAmount).toBe(0);
    expect(result.orderMultiplier).toBeNull();
  });
});

describe('calcKhuyenMai: biên', () => {
  it('giá gốc bằng 0 thì không có biên lãi và mức giảm tối đa', () => {
    const result = calcKhuyenMai({ ...BASE, price: 0, discount: { type: 'percent', value: 0.2 } });
    expect(result.marginBeforePercent).toBeNull();
    expect(result.maxDiscountPercent).toBeNull();
  });

  it('phí phần trăm từ 100% trở lên thì không có mức giảm tối đa', () => {
    const result = calcKhuyenMai({ ...BASE, percentFees: 1, discount: { type: 'percent', value: 0 } });
    expect(result.maxDiscountPercent).toBeNull();
  });
});

describe('clampDiscount (AC 7)', () => {
  it('giảm phần trăm nằm trong 0–100%', () => {
    expect(clampDiscount({ type: 'percent', value: 1.5 }, 150000)).toEqual({ type: 'percent', value: 1 });
    expect(clampDiscount({ type: 'percent', value: -0.1 }, 150000)).toEqual({ type: 'percent', value: 0 });
  });

  it('giảm tiền không vượt giá gốc', () => {
    expect(clampDiscount({ type: 'amount', value: 200000 }, 150000)).toEqual({ type: 'amount', value: 150000 });
  });

  it('mua X tặng Y: X ít nhất 1, Y không âm', () => {
    expect(clampDiscount({ type: 'buyXgetY', x: 0, y: -1 }, 150000)).toEqual({ type: 'buyXgetY', x: 1, y: 0 });
  });
});

describe('calcKhuyenMai: bất biến', () => {
  const discounts = [0, 0.05, 0.1, 0.2, 0.3, 0.348, 0.35, 0.5, 0.75, 1];
  const prices = [1000, 49000, 150000, 999999];

  it('mọi kết quả tiền là số nguyên, lãi = doanh thu − chi phí', () => {
    for (const price of prices) {
      for (const value of discounts) {
        const r = calcKhuyenMai({ ...BASE, price, discount: { type: 'percent', value } });
        for (const amount of [r.priceAfter, r.profitBefore, r.profitAfter, r.maxDiscountAmount]) {
          expect(Number.isSafeInteger(amount)).toBe(true);
        }
        expect(r.profitAfter).toBe(r.priceAfter - r.totalCostAfter);
      }
    }
  });

  it('giảm dưới mức tối đa thì không lỗ (trừ sai số làm tròn 1 đ)', () => {
    for (const price of prices) {
      const { maxDiscountPercent } = calcKhuyenMai({ ...BASE, price, discount: { type: 'percent', value: 0 } });
      if (maxDiscountPercent === null || maxDiscountPercent === 0) continue;
      const below = calcKhuyenMai({ ...BASE, price, discount: { type: 'percent', value: (maxDiscountPercent - 0.1) / 100 } });
      expect(below.profitAfter).toBeGreaterThanOrEqual(-1);
      const above = calcKhuyenMai({ ...BASE, price, discount: { type: 'percent', value: (maxDiscountPercent + 0.1) / 100 } });
      expect(above.isLoss).toBe(true);
    }
  });

  it('hệ số đơn nhân lãi sau không thấp hơn lãi trước', () => {
    for (const value of [0.05, 0.1, 0.2, 0.3]) {
      const r = calcKhuyenMai({ ...BASE, discount: { type: 'percent', value } });
      expect(r.orderMultiplier).not.toBeNull();
      expect((r.orderMultiplier ?? 0) * r.profitAfter).toBeGreaterThanOrEqual(r.profitBefore);
    }
  });
});
