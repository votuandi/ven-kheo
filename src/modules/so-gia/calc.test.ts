import { runVectors } from '@/test/vectors';

import { calcSoGia, type SoGiaInput, type SoGiaResult } from './calc';

/** Vector của US-28 ghi giá mỗi 100 ml dưới khóa `per100ml`: đổi tên khóa, không làm tròn hộ. */
function asVector(result: SoGiaResult) {
  return {
    per100ml: result.basis?.unit === 'ml' && result.basis.size === 100 ? result.options.map((o) => o.unitPrice) : undefined,
    cheaperIndex: result.cheaperIndex,
    cheaperByPercent: result.cheaperByPercent,
  };
}

// AC 1: ví dụ tính tay của US-28 trong spec/test-vectors.json.
runVectors<SoGiaInput>('US-28_so_gia', (input) => asVector(calcSoGia(input)));

describe('calcSoGia: quy đổi đơn vị (AC 2)', () => {
  it('ml và l quy về mỗi 100 ml, như nhau dù nhập đơn vị nào', () => {
    const result = calcSoGia({
      options: [
        { price: 49000, amount: 1.5, unit: 'l' },
        { price: 49000, amount: 1500, unit: 'ml' },
      ],
    });
    expect(result.basis).toEqual({ unit: 'ml', size: 100 });
    expect(result.options.map((o) => o.unitPrice)).toEqual([3267, 3267]);
    expect(result.tied).toBe(true);
  });

  it('g và kg quy về mỗi 100 g', () => {
    const result = calcSoGia({
      options: [
        { price: 25000, amount: 500, unit: 'g' },
        { price: 45000, amount: 1, unit: 'kg' },
      ],
    });
    expect(result.basis).toEqual({ unit: 'g', size: 100 });
    expect(result.options.map((o) => o.unitPrice)).toEqual([5000, 4500]);
    expect(result.cheaperIndex).toBe(1);
    expect(result.cheaperByPercent).toBe(10);
    expect(result.savingPerBasis).toBe(500);
  });

  it('cái tính giá mỗi cái', () => {
    const result = calcSoGia({
      options: [
        { price: 10000, amount: 3, unit: 'cai' },
        { price: 30000, amount: 10, unit: 'cai' },
      ],
    });
    expect(result.basis).toEqual({ unit: 'cai', size: 1 });
    expect(result.options.map((o) => o.unitPrice)).toEqual([3333, 3000]);
    expect(result.cheaperIndex).toBe(1);
  });

  it.each([
    ['ml với g', 'ml', 'g'],
    ['kg với l', 'kg', 'l'],
    ['cái với ml', 'cai', 'ml'],
  ] as const)('không so %s: báo khác loại, không xếp hạng', (_, a, b) => {
    const result = calcSoGia({
      options: [
        { price: 10000, amount: 1, unit: a },
        { price: 20000, amount: 1, unit: b },
      ],
    });
    expect(result.mismatch).toBe(true);
    expect(result.basis).toBeNull();
    expect(result.ranking).toEqual([]);
    expect(result.cheaperIndex).toBeNull();
    expect(result.options.every((o) => o.unitPrice === null)).toBe(true);
  });
});

describe('calcSoGia: bằng nhau (AC 3)', () => {
  it('hai gói cùng giá đơn vị thì ghi bằng nhau, không có gói rẻ hơn', () => {
    const result = calcSoGia({
      options: [
        { price: 20000, amount: 500, unit: 'ml' },
        { price: 40000, amount: 1, unit: 'l' },
      ],
    });
    expect(result.tied).toBe(true);
    expect(result.cheaperIndex).toBeNull();
    expect(result.cheaperByPercent).toBeNull();
    expect(result.savingPerBasis).toBeNull();
  });

  it('chênh dưới 0,05% (hiện ra 0%) cũng tính là bằng nhau', () => {
    const result = calcSoGia({
      options: [
        { price: 100000, amount: 1000, unit: 'g' },
        { price: 100001, amount: 1000, unit: 'g' },
      ],
    });
    expect(result.tied).toBe(true);
    expect(result.cheaperIndex).toBeNull();
  });
});

describe('calcSoGia: hai đến bốn gói', () => {
  it('xếp hạng từ rẻ đến đắt, so gói rẻ nhất với gói rẻ nhì', () => {
    const result = calcSoGia({
      options: [
        { price: 32000, amount: 900, unit: 'ml' },
        { price: 49000, amount: 1.5, unit: 'l' },
        { price: 12000, amount: 330, unit: 'ml' },
        { price: 90000, amount: 3, unit: 'l' },
      ],
    });
    expect(result.options.map((o) => o.unitPrice)).toEqual([3556, 3267, 3636, 3000]);
    expect(result.ranking).toEqual([3, 1, 0, 2]);
    expect(result.options.map((o) => o.rank)).toEqual([3, 2, 4, 1]);
    expect(result.cheaperIndex).toBe(3);
    expect(result.runnerUpIndex).toBe(1);
    // 3.000 so với 3.266,67: rẻ hơn 8,16% → 8,2%.
    expect(result.cheaperByPercent).toBe(8.2);
    expect(result.savingPerBasis).toBe(267);
  });

  it('gói chưa nhập đủ giá hoặc lượng thì bỏ qua, các gói còn lại vẫn so', () => {
    const result = calcSoGia({
      options: [
        { price: 32000, amount: 900, unit: 'ml' },
        { price: 0, amount: 1, unit: 'l' },
        { price: 49000, amount: 1.5, unit: 'l' },
      ],
    });
    expect(result.options[1]?.unitPrice).toBeNull();
    expect(result.options[1]?.rank).toBeNull();
    expect(result.ranking).toEqual([2, 0]);
    expect(result.cheaperIndex).toBe(2);
  });

  it('chưa đủ hai gói hợp lệ thì chưa xếp hạng', () => {
    const result = calcSoGia({ options: [{ price: 32000, amount: 900, unit: 'ml' }, { price: 49000, amount: 0, unit: 'l' }] });
    expect(result.options[0]?.unitPrice).toBe(3556);
    expect(result.ranking).toEqual([]);
    expect(result.cheaperIndex).toBeNull();
    expect(result.tied).toBe(false);
  });

  it('bất biến: gói rẻ nhất có giá đơn vị không cao hơn gói nào, phần trăm không âm', () => {
    const units = ['g', 'kg'] as const;
    for (let seed = 1; seed <= 200; seed += 1) {
      const options = [0, 1, 2].map((k) => ({
        price: ((seed * 7919 + k * 104729) % 500000) + 1000,
        amount: ((seed * 31 + k * 17) % 2000) / 4 + 0.25,
        unit: units[(seed + k) % 2] ?? 'g',
      }));
      const result = calcSoGia({ options });
      const prices = result.options.map((o) => o.unitPrice ?? Infinity);
      const best = result.ranking[0];
      expect(best).toBeDefined();
      for (const price of prices) expect(prices[best ?? 0]).toBeLessThanOrEqual(price);
      if (!result.tied) expect(result.cheaperByPercent ?? -1).toBeGreaterThan(0);
    }
  });
});
