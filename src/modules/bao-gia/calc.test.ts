import { runVectors } from '@/test/vectors';

import { calcBaoGia, lineAmount, type BaoGiaInput } from './calc';

type VectorInput = { items: { qty: number; unitPrice: number }[]; discount: number };

// AC 1: ví dụ tính tay của US-16 trong spec/test-vectors.json.
runVectors<VectorInput>('US-16_bao_gia', (input) =>
  calcBaoGia({ items: input.items.map((item) => ({ quantity: item.qty, unitPrice: item.unitPrice })), discount: { kind: 'amount', value: input.discount } }),
);

describe('calcBaoGia', () => {
  const items = [
    { quantity: 2, unitPrice: 150000 },
    { quantity: 1, unitPrice: 350000 },
    { quantity: 1, unitPrice: 180000 },
  ];

  it('giảm theo phần trăm tính trên tạm tính, làm tròn đến đồng', () => {
    expect(calcBaoGia({ items, discount: { kind: 'percent', value: 0.05 } })).toEqual({ subtotal: 830000, discount: 41500, total: 788500 });
    expect(calcBaoGia({ items: [{ quantity: 1, unitPrice: 99999 }], discount: { kind: 'percent', value: 0.1 } }).discount).toBe(10000);
  });

  it('không giảm quá tạm tính, tổng không âm', () => {
    expect(calcBaoGia({ items, discount: { kind: 'amount', value: 2_000_000 } })).toEqual({ subtotal: 830000, discount: 830000, total: 0 });
    expect(calcBaoGia({ items, discount: { kind: 'percent', value: 1.5 } }).total).toBe(0);
  });

  it('chưa có hạng mục thì mọi số bằng 0', () => {
    expect(calcBaoGia({ items: [], discount: { kind: 'amount', value: 30000 } })).toEqual({ subtotal: 0, discount: 0, total: 0 });
  });

  it('số lượng lẻ (m², mét) làm tròn thành tiền từng dòng đến đồng', () => {
    expect(lineAmount({ quantity: 12.5, unitPrice: 45000 })).toBe(562500);
    expect(lineAmount({ quantity: 0.333, unitPrice: 10000 })).toBe(3330);
    expect(lineAmount({ quantity: 1 / 3, unitPrice: 10000 })).toBe(3333);
  });

  it('bất biến: tạm tính bằng tổng thành tiền các dòng, tổng cộng giảm giá bằng tạm tính', () => {
    // Bộ sinh số giả ngẫu nhiên có hạt cố định để test lặp lại được.
    let seed = 16;
    const next = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % (max + 1);
    };
    for (let run = 0; run < 300; run++) {
      const lines = Array.from({ length: next(12) }, () => ({ quantity: next(1000) / (next(1) ? 1 : 8), unitPrice: next(50_000_000) }));
      const input: BaoGiaInput = {
        items: lines,
        discount: next(1) ? { kind: 'amount', value: next(100_000_000) } : { kind: 'percent', value: next(1000) / 1000 },
      };
      const result = calcBaoGia(input);
      expect(result.subtotal).toBe(lines.reduce((sum, line) => sum + lineAmount(line), 0));
      expect(result.total + result.discount).toBe(result.subtotal);
      expect(result.total).toBeGreaterThanOrEqual(0);
      expect(Number.isSafeInteger(result.total)).toBe(true);
    }
  });
});
