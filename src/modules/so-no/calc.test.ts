import { runVectors } from '@/test/vectors';

import { balanceOf, bookTotal, checkPayment } from './calc';

// AC 2: ví dụ tính tay của US-26 trong spec/test-vectors.json.
runVectors<{ balances: number[] }>('US-26_so_no', (input) => bookTotal(input.balances));

type Step = { kind: 'debt' | 'payment'; amount: number };

/** Bộ sinh số giả ngẫu nhiên có seed (mulberry32), để test bất biến lặp lại được. */
function randomSteps(seed: number, count: number): Step[] {
  let a = seed;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: count }, () => ({ kind: next() < 0.5 ? 'debt' : 'payment', amount: 1 + Math.floor(next() * 5000000) }));
}
const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);

const debt = (amount: number) => ({ kind: 'debt' as const, amount });
const payment = (amount: number) => ({ kind: 'payment' as const, amount });

describe('balanceOf (AC 1)', () => {
  it('bằng tổng ghi nợ trừ tổng đã trả', () => {
    expect(balanceOf([debt(1000000), debt(250000)])).toBe(1250000);
    expect(balanceOf([debt(630000), payment(200000)])).toBe(430000);
    expect(balanceOf([])).toBe(0);
  });

  it('trả dư đã xác nhận thì số dư âm đúng phần dư', () => {
    expect(balanceOf([debt(180000), payment(200000)])).toBe(-20000);
  });

  it('bất biến: số dư bằng tổng nợ trừ tổng trả, không phụ thuộc thứ tự ghi', () => {
    for (const seed of SEEDS) {
      const entries = randomSteps(seed, seed);
      const sum = (kind: Step['kind']) => entries.filter((e) => e.kind === kind).reduce((s, e) => s + e.amount, 0);
      expect(balanceOf(entries)).toBe(sum('debt') - sum('payment'));
      expect(balanceOf([...entries].reverse())).toBe(balanceOf(entries));
    }
  });
});

describe('checkPayment (AC 1)', () => {
  it('trả không quá số dư thì ghi luôn; trả dư thì cần người dùng xác nhận', () => {
    expect(checkPayment(430000, 430000)).toBe('ok');
    expect(checkPayment(430000, 200000)).toBe('ok');
    expect(checkPayment(430000, 430001)).toBe('overpay');
    expect(checkPayment(0, 1)).toBe('overpay');
    expect(checkPayment(-20000, 1)).toBe('overpay');
  });

  it('bất biến: không xác nhận trả dư thì số dư không bao giờ âm', () => {
    for (const seed of SEEDS) {
      const kept: Step[] = [];
      for (const step of randomSteps(seed, 40)) {
        if (step.kind === 'payment' && checkPayment(balanceOf(kept), step.amount) === 'overpay') continue;
        kept.push(step);
        expect(balanceOf(kept)).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('bookTotal (AC 2)', () => {
  it('chỉ cộng người còn nợ; người đã trả hết hay trả dư không vào tổng', () => {
    expect(bookTotal([1250000, 0, -20000, 430000])).toEqual({ total: 1680000, count: 2 });
    expect(bookTotal([])).toEqual({ total: 0, count: 0 });
  });
});
