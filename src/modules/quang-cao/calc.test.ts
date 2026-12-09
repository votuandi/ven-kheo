import { runVectors } from '@/test/vectors';

import { calcQuangCao, type QuangCaoInput } from './calc';

// AC 1, AC 2, AC 3, AC 5: ví dụ tính tay của US-06 trong spec/test-vectors.json.
runVectors<QuangCaoInput>('US-06_quang_cao', calcQuangCao);

const BASE: QuangCaoInput = { price: 150000, profitBeforeAds: 49000 };

describe('calcQuangCao: hòa vốn (AC 1)', () => {
  it('chỉ có giá bán và lãi trước quảng cáo thì chưa có mục tiêu, chưa kiểm chiến dịch', () => {
    const result = calcQuangCao(BASE);
    expect(result).toMatchObject({ lossBeforeAds: false, breakEvenRoas: 3.06, maxSpendPerOrder: 49000 });
    expect(result.targetRoas).toBeNull();
    expect(result.targetUnreachable).toBe(false);
    expect(result.status).toBeNull();
    expect(result.dailyProfitApprox).toBeNull();
  });

  it('ROAS làm tròn hai chữ số thập phân, nửa lên (AC 8)', () => {
    expect(calcQuangCao({ price: 100000, profitBeforeAds: 40000 }).breakEvenRoas).toBe(2.5);
    expect(calcQuangCao({ price: 100005, profitBeforeAds: 40000 }).breakEvenRoas).toBe(2.5);
    expect(calcQuangCao({ price: 100200, profitBeforeAds: 40000 }).breakEvenRoas).toBe(2.51);
  });
});

describe('calcQuangCao: lãi mong muốn (AC 2, AC 7)', () => {
  it('lãi mong muốn bằng 0 thì mục tiêu trùng hòa vốn', () => {
    const result = calcQuangCao({ ...BASE, targetProfit: 0 });
    expect(result.targetSpendPerOrder).toBe(49000);
    expect(result.targetRoas).toBe(result.breakEvenRoas);
  });

  it.each([49000, 60000])('lãi mong muốn %i đ không thấp hơn lãi trước quảng cáo thì báo không đạt được', (targetProfit) => {
    const result = calcQuangCao({ ...BASE, targetProfit });
    expect(result.targetUnreachable).toBe(true);
    expect(result.targetSpendPerOrder).toBeNull();
    expect(result.targetRoas).toBeNull();
    expect(result.breakEvenRoas).toBe(3.06);
  });
});

describe('calcQuangCao: chiến dịch đang chạy (AC 3, AC 4, AC 5)', () => {
  it('ROAS dưới hòa vốn thì đang lỗ, kèm số lỗ mỗi đơn', () => {
    const result = calcQuangCao({ ...BASE, targetProfit: 20000, runningRoas: 2.5, dailyBudget: 500000 });
    expect(result.status).toBe('LOSS');
    expect(result.actualSpendPerOrder).toBe(60000);
    expect(result.profitAfterAds).toBe(-11000);
    expect(result.dailyProfitApprox).toBe(-92000);
  });

  it('ROAS đạt mục tiêu thì báo đạt', () => {
    const result = calcQuangCao({ ...BASE, targetProfit: 20000, runningRoas: 6, dailyBudget: 500000 });
    expect(result.status).toBe('PROFIT_AT_TARGET');
    expect(result.profitAfterAds).toBe(24000);
  });

  it('không nhập lãi mong muốn thì có lãi là đủ', () => {
    expect(calcQuangCao({ ...BASE, runningRoas: 4 }).status).toBe('PROFIT');
  });

  it('ROAS đúng hòa vốn chưa làm tròn thì hòa vốn', () => {
    expect(calcQuangCao({ price: 150000, profitBeforeAds: 50000, runningRoas: 3 }).status).toBe('BREAK_EVEN');
  });

  it('mục tiêu không đạt được thì chiến dịch có lãi vẫn chưa đạt mục tiêu', () => {
    expect(calcQuangCao({ ...BASE, targetProfit: 60000, runningRoas: 10 }).status).toBe('PROFIT_BELOW_TARGET');
  });

  it('không có ngân sách thì vẫn tính mỗi đơn, chưa tính mỗi ngày', () => {
    const result = calcQuangCao({ ...BASE, runningRoas: 4 });
    expect(result.profitAfterAds).toBe(11500);
    expect(result.dailyProfitApprox).toBeNull();
  });

  it('ROAS bằng 0 thì chưa kiểm chiến dịch', () => {
    const result = calcQuangCao({ ...BASE, runningRoas: 0, dailyBudget: 500000 });
    expect(result.status).toBeNull();
    expect(result.actualSpendPerOrder).toBeNull();
  });
});

describe('calcQuangCao: lỗ trước quảng cáo (AC 6)', () => {
  it.each([0, -5000])('lãi trước quảng cáo %i đ thì không có ROAS', (profitBeforeAds) => {
    const result = calcQuangCao({ price: 150000, profitBeforeAds, targetProfit: 20000, runningRoas: 4, dailyBudget: 500000 });
    expect(result.lossBeforeAds).toBe(true);
    expect(result.breakEvenRoas).toBeNull();
    expect(result.targetRoas).toBeNull();
    expect(result.maxSpendPerOrder).toBe(0);
    expect(result.status).toBeNull();
  });

  it('giá bán bằng 0 thì chưa có ROAS', () => {
    expect(calcQuangCao({ price: 0, profitBeforeAds: 10000 }).breakEvenRoas).toBeNull();
  });
});

describe('calcQuangCao: bất biến', () => {
  const prices = [50000, 99999, 150000, 1234567];
  const profits = [1, 7000, 33333, 49000];
  const roases = [0.5, 1, 2.35, 3.06, 4, 12.5];

  it('mọi kết quả tiền là số nguyên đồng', () => {
    for (const price of prices)
      for (const profitBeforeAds of profits)
        for (const runningRoas of roases) {
          const r = calcQuangCao({ price, profitBeforeAds, targetProfit: 1000, runningRoas, dailyBudget: 300000 });
          for (const value of [r.maxSpendPerOrder, r.targetSpendPerOrder, r.actualSpendPerOrder, r.profitAfterAds, r.dailyProfitApprox]) {
            if (value !== null) expect(Number.isSafeInteger(value)).toBe(true);
          }
        }
  });

  it('chi thực tế cộng lãi sau quảng cáo bằng lãi trước quảng cáo', () => {
    for (const price of prices)
      for (const profitBeforeAds of profits)
        for (const runningRoas of roases) {
          const r = calcQuangCao({ price, profitBeforeAds, runningRoas });
          expect((r.actualSpendPerOrder ?? 0) + (r.profitAfterAds ?? 0)).toBe(profitBeforeAds);
        }
  });

  it('chạy đúng ROAS mục tiêu thì lãi mỗi đơn không thấp hơn lãi mong muốn quá 1%', () => {
    for (const price of prices)
      for (const profitBeforeAds of profits) {
        const targetProfit = Math.floor(profitBeforeAds / 2);
        const { targetRoas } = calcQuangCao({ price, profitBeforeAds, targetProfit });
        if (targetRoas === null) continue;
        const atTarget = calcQuangCao({ price, profitBeforeAds, targetProfit, runningRoas: targetRoas });
        // ROAS hiện hai chữ số thập phân nên chi thực tế lệch chi mục tiêu tối đa ~0,5% giá bán ÷ ROAS.
        expect(atTarget.actualSpendPerOrder).toBeLessThanOrEqual(Math.ceil((profitBeforeAds - targetProfit) * 1.01) + 1);
      }
  });
});
