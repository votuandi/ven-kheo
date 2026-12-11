import { giftTotal } from './calc';

/** Bộ sinh số giả ngẫu nhiên có seed (mulberry32), để test bất biến lặp lại được. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('giftTotal (AC 4)', () => {
  it('cộng các phong bì và đếm số dòng', () => {
    expect(giftTotal([2000000, 1000000, 500000, 500000, 300000])).toEqual({ total: 4300000, count: 5 });
  });

  it('không có dòng nào thì tổng 0', () => {
    expect(giftTotal([])).toEqual({ total: 0, count: 0 });
  });

  it('bất biến: tách danh sách làm hai thì tổng hai phần bằng tổng cả danh sách', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const next = random(seed);
      const amounts = Array.from({ length: Math.floor(next() * 40) }, () => 1 + Math.floor(next() * 50_000_000));
      const cut = Math.floor(next() * (amounts.length + 1));
      const whole = giftTotal(amounts);
      const left = giftTotal(amounts.slice(0, cut));
      const right = giftTotal(amounts.slice(cut));
      expect(left.total + right.total).toBe(whole.total);
      expect(left.count + right.count).toBe(whole.count);
      expect(Number.isSafeInteger(whole.total)).toBe(true);
    }
  });
});
