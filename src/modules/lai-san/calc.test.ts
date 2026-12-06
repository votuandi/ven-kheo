import { runVectors } from '@/test/vectors';

import { calcLaiSan, type FeeItem, type LaiSanInput } from './calc';

const TIKTOK_SAMPLE: FeeItem[] = [
  { code: 'commission', type: 'percent', rate: 0.04, base: 'price' },
  { code: 'transaction', type: 'percent', rate: 0.06, base: 'afterVoucher' },
  { code: 'handling', type: 'fixed', amount: 3000 },
];

// AC 1, AC 9: mọi ví dụ tính tay của US-03 trong spec/test-vectors.json.
runVectors<LaiSanInput>('US-03_lai_san', calcLaiSan);

describe('calcLaiSan: trường bỏ trống (AC 2)', () => {
  it('bỏ trống voucher, quảng cáo, đóng gói tính như 0', () => {
    const full = calcLaiSan({ price: 150000, cost: 70000, voucher: 0, adsPerOrder: 0, packaging: 0, fees: TIKTOK_SAMPLE });
    const sparse = calcLaiSan({ price: 150000, cost: 70000, fees: TIKTOK_SAMPLE });
    expect(sparse).toEqual(full);
  });
});

describe('calcLaiSan: trạng thái lỗ (AC 4)', () => {
  it('lãi âm thì cờ isLoss bật, lãi bằng 0 hoặc dương thì không', () => {
    const loss = calcLaiSan({ price: 50000, cost: 60000, fees: [] });
    expect(loss.profit).toBe(-10000);
    expect(loss.isLoss).toBe(true);
    expect(calcLaiSan({ price: 50000, cost: 50000, fees: [] }).isLoss).toBe(false);
    expect(calcLaiSan({ price: 50000, cost: 10000, fees: [] }).isLoss).toBe(false);
  });

  it('không trả -0 khi lãi hoặc biên lãi bằng 0', () => {
    const even = calcLaiSan({ price: 100000, cost: 100000, fees: [] });
    expect(Object.is(even.profit, 0)).toBe(true);
    expect(Object.is(even.marginPercent, 0)).toBe(true);
  });
});

describe('calcLaiSan: từng dòng phí', () => {
  it('trả về một dòng cho mỗi loại phí, theo thứ tự bảng phí, cộng lại bằng tổng phí', () => {
    const result = calcLaiSan({ price: 150000, cost: 70000, voucher: 10000, fees: TIKTOK_SAMPLE });
    expect(result.feeLines).toEqual([
      { code: 'commission', amount: 6000 },
      { code: 'transaction', amount: 8400 },
      { code: 'handling', amount: 3000 },
    ]);
    expect(result.feeTotal).toBe(17400);
  });

  it('voucher lớn hơn giá bán thì phí trên giá sau voucher bằng 0, không âm', () => {
    const result = calcLaiSan({
      price: 10000,
      cost: 0,
      voucher: 15000,
      fees: [{ code: 'transaction', type: 'percent', rate: 0.06, base: 'afterVoucher' }],
    });
    expect(result.feeLines).toEqual([{ code: 'transaction', amount: 0 }]);
  });
});

describe('calcLaiSan: bất biến', () => {
  // Bộ sinh giả ngẫu nhiên cố định hạt giống để test lặp lại được.
  function lcg(seed: number) {
    let state = seed;
    return (max: number) => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state % (max + 1);
    };
  }

  const next = lcg(20261203);
  const cases = Array.from({ length: 300 }, () => {
    const price = next(2000) * 500;
    const input: LaiSanInput = {
      price,
      cost: next(1500) * 500,
      voucher: next(40) * 1000,
      adsPerOrder: next(30) * 1000,
      packaging: next(10) * 500,
      fees: [
        { code: 'commission', type: 'percent', rate: next(150) / 1000, base: 'price' },
        { code: 'transaction', type: 'percent', rate: next(80) / 1000, base: next(1) === 0 ? 'price' : 'afterVoucher' },
        { code: 'handling', type: 'fixed', amount: next(10) * 500 },
      ],
    };
    return input;
  });

  it('tổng chi phí cộng lãi bằng đúng giá bán', () => {
    for (const input of cases) {
      const r = calcLaiSan(input);
      expect(r.totalCost + r.profit).toBe(input.price);
    }
  });

  it('mọi kết quả tiền là số nguyên và các dòng phí cộng lại bằng tổng phí', () => {
    for (const input of cases) {
      const r = calcLaiSan(input);
      const money = [r.feeTotal, r.totalCost, r.profit, ...r.feeLines.map((line) => line.amount)];
      for (const value of money) expect(Number.isSafeInteger(value)).toBe(true);
      expect(r.feeLines.reduce((sum, line) => sum + line.amount, 0)).toBe(r.feeTotal);
    }
  });

  it('biên lãi cùng dấu với lãi và lệch tỷ lệ thật không quá 0,05 điểm phần trăm', () => {
    for (const input of cases) {
      const r = calcLaiSan(input);
      if (input.price === 0) {
        expect(r.marginPercent).toBeNull();
        continue;
      }
      expect(r.marginPercent).not.toBeNull();
      const margin = r.marginPercent ?? 0;
      expect(Math.abs(margin - (r.profit / input.price) * 100)).toBeLessThanOrEqual(0.05 + 1e-9);
      if (r.profit < 0) expect(margin).toBeLessThanOrEqual(0);
      if (r.profit > 0) expect(margin).toBeGreaterThanOrEqual(0);
    }
  });

  it('không đổi đầu vào', () => {
    const input: LaiSanInput = { price: 150000, cost: 70000, voucher: 10000, fees: TIKTOK_SAMPLE };
    const snapshot = JSON.stringify(input);
    calcLaiSan(input);
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});

describe('calcLaiSan: mức trần của phí phần trăm (US-10, bảng phí khai báo mức trần)', () => {
  const xtra: FeeItem = { code: 'xtra', type: 'percent', rate: 0.05, base: 'price', cap: 50000 };

  it('phí vượt trần thì chỉ tính bằng mức trần', () => {
    // 5% của 2.000.000 = 100.000, trần 50.000.
    expect(calcLaiSan({ price: 2000000, cost: 0, fees: [xtra] }).feeLines).toEqual([{ code: 'xtra', amount: 50000 }]);
  });

  it('phí dưới trần thì tính như thường', () => {
    expect(calcLaiSan({ price: 150000, cost: 0, fees: [xtra] }).feeLines).toEqual([{ code: 'xtra', amount: 7500 }]);
  });
});
