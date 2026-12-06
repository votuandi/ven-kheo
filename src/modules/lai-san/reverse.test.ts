import { runVectors } from '@/test/vectors';

import { calcLaiSan, calcTinhNguoc, reverseLaiSan, type FeeItem, type LaiSanCosts, type ReverseTarget, type TinhNguocInput } from './calc';

const TIKTOK_SAMPLE: FeeItem[] = [
  { code: 'commission', type: 'percent', rate: 0.04, base: 'price' },
  { code: 'transaction', type: 'percent', rate: 0.06, base: 'price' },
  { code: 'handling', type: 'fixed', amount: 3000 },
];

// AC 1, AC 2, AC 3: mọi ví dụ tính tay của US-04 trong spec/test-vectors.json.
runVectors<TinhNguocInput>('US-04_tinh_nguoc', calcTinhNguoc);

function meetsTarget(profit: number, price: number, target: ReverseTarget): boolean {
  if (target.targetMargin !== undefined) return profit >= target.targetMargin * price - 1e-6;
  return profit >= target.targetProfit;
}

describe('calcTinhNguoc: không có nghiệm (AC 3)', () => {
  it('tổng phí phần trăm cộng biên lãi đúng 100% thì không có giá', () => {
    expect(calcTinhNguoc({ fixedCost: 98000, percentFees: 0.1, targetMargin: 0.9 })).toEqual({ ok: false, error: 'NO_PRICE' });
    expect(calcTinhNguoc({ fixedCost: 98000, percentFees: 0.3, targetMargin: 0.7 })).toEqual({ ok: false, error: 'NO_PRICE' });
  });

  it('vượt 100% cũng không có giá, kể cả theo số tiền khi phí phần trăm từ 100% trở lên', () => {
    expect(calcTinhNguoc({ fixedCost: 98000, percentFees: 0.5, targetMargin: 0.6 })).toEqual({ ok: false, error: 'NO_PRICE' });
    expect(calcTinhNguoc({ fixedCost: 98000, percentFees: 1, targetProfit: 1000 })).toEqual({ ok: false, error: 'NO_PRICE' });
  });

  it('kết quả không trả con số nào khi không có nghiệm', () => {
    const result = calcTinhNguoc({ fixedCost: 98000, percentFees: 0.1, targetMargin: 0.95 });
    expect(Object.keys(result).sort()).toEqual(['error', 'ok']);
  });
});

describe('calcTinhNguoc: làm tròn lên (AC 4)', () => {
  it('giá gợi ý là bội số 1.000 đ, không thấp hơn giá chưa làm tròn', () => {
    const result = calcTinhNguoc({ fixedCost: 98000, percentFees: 0.1, targetMargin: 0.3 });
    if (!result.ok) throw new Error('phải có nghiệm');
    expect(result.suggestedPrice % 1000).toBe(0);
    expect(result.suggestedPrice).toBeGreaterThanOrEqual(result.rawPrice);
  });

  it('giá chưa làm tròn đã là bội số 1.000 đ thì giữ nguyên', () => {
    // (90.000 + 0) ÷ (1 − 0,1) = 100.000
    const result = calcTinhNguoc({ fixedCost: 90000, percentFees: 0.1, targetProfit: 0 });
    expect(result).toMatchObject({ ok: true, rawPrice: 100000, suggestedPrice: 100000, profit: 0 });
  });

  it('không trả -0 khi lãi bằng 0', () => {
    const result = calcTinhNguoc({ fixedCost: 90000, percentFees: 0.1, targetProfit: 0 });
    if (!result.ok) throw new Error('phải có nghiệm');
    expect(Object.is(result.profit, 0)).toBe(true);
  });
});

describe('reverseLaiSan: dựng từ chi phí của màn Lãi sàn', () => {
  const journey: LaiSanCosts = { cost: 70000, voucher: 10000, adsPerOrder: 12000, packaging: 3000, fees: TIKTOK_SAMPLE };

  it('user journey: áo thun TikTok Shop, biên lãi 30% ra 164.000 đ, lãi 49.600 đ, biên lãi 30,2%', () => {
    expect(reverseLaiSan(journey, { targetMargin: 0.3 })).toEqual({
      ok: true,
      fixedCost: 98000,
      percentFees: 0.1,
      rawPrice: 163333,
      suggestedPrice: 164000,
      profit: 49600,
      marginPercent: 30.2,
    });
  });

  it('theo số tiền lãi 40.000 đ ra 154.000 đ', () => {
    expect(reverseLaiSan(journey, { targetProfit: 40000 })).toMatchObject({ ok: true, suggestedPrice: 154000 });
  });

  it('không có nghiệm vẫn trả chi phí cố định và tổng phí phần trăm để màn hình hiện', () => {
    expect(reverseLaiSan(journey, { targetMargin: 0.9 })).toEqual({ ok: false, error: 'NO_PRICE', fixedCost: 98000, percentFees: 0.1 });
  });

  it('lãi và biên lãi hiện ra khớp đúng màn Lãi sàn khi dùng giá gợi ý (phí tính trên giá sau voucher)', () => {
    const costs: LaiSanCosts = {
      cost: 70000,
      voucher: 20000,
      fees: [
        { code: 'commission', type: 'percent', rate: 0.05, base: 'price' },
        { code: 'payment', type: 'percent', rate: 0.05, base: 'afterVoucher' },
        { code: 'handling', type: 'fixed', amount: 3000 },
      ],
    };
    const result = reverseLaiSan(costs, { targetMargin: 0.25 });
    if (!result.ok) throw new Error('phải có nghiệm');
    const forward = calcLaiSan({ ...costs, price: result.suggestedPrice });
    expect(result.profit).toBe(forward.profit);
    expect(result.marginPercent).toBe(forward.marginPercent);
  });
});

describe('reverseLaiSan: đối chiếu với hàm tính xuôi của US-03 (AC 4, AC 7)', () => {
  function lcg(seed: number) {
    let state = seed;
    return (max: number) => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state % (max + 1);
    };
  }

  const next = lcg(20261206);
  const cases = Array.from({ length: 500 }, () => {
    const costs: LaiSanCosts = {
      cost: next(1500) * 500 + next(999),
      voucher: next(40) * 1000,
      adsPerOrder: next(30) * 1000 + next(9),
      packaging: next(10) * 500,
      fees: [
        { code: 'commission', type: 'percent', rate: next(150) / 1000, base: 'price' },
        { code: 'transaction', type: 'percent', rate: next(80) / 1000, base: next(1) === 0 ? 'price' : 'afterVoucher' },
        { code: 'handling', type: 'fixed', amount: next(10) * 500 },
        ...(next(3) === 0 ? [{ code: 'xtra', type: 'percent', rate: 0.03, base: 'price', cap: 20000 } as const] : []),
      ],
    };
    const target: ReverseTarget = next(1) === 0 ? { targetMargin: next(60) / 100 } : { targetProfit: next(200) * 500 };
    return { costs, target };
  });

  it('đưa giá gợi ý vào hàm tính xuôi ra lãi không thấp hơn mục tiêu', () => {
    let solved = 0;
    for (const { costs, target } of cases) {
      const result = reverseLaiSan(costs, target);
      if (!result.ok) continue;
      solved += 1;
      const forward = calcLaiSan({ ...costs, price: result.suggestedPrice });
      expect(meetsTarget(forward.profit, result.suggestedPrice, target)).toBe(true);
      expect(result.profit).toBe(forward.profit);
    }
    expect(solved).toBeGreaterThan(400);
  });

  it('giá gợi ý luôn là bội số 1.000 đ và mọi số tiền là số nguyên', () => {
    for (const { costs, target } of cases) {
      const result = reverseLaiSan(costs, target);
      if (!result.ok) continue;
      expect(result.suggestedPrice % 1000).toBe(0);
      for (const value of [result.rawPrice, result.suggestedPrice, result.profit, result.fixedCost]) {
        expect(Number.isSafeInteger(value)).toBe(true);
      }
    }
  });

  it('chỉ báo không có nghiệm khi tổng phí phần trăm cộng biên lãi từ 100% trở lên', () => {
    for (const { costs, target } of cases) {
      const result = reverseLaiSan(costs, target);
      const needed = result.percentFees + (target.targetMargin ?? 0);
      expect(result.ok).toBe(needed < 1);
    }
  });
});
