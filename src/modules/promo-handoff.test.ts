// Đối chiếu hai module qua tham số điều hướng (US-05, AC 6): Lãi sàn chuyển sang Khuyến mãi, chưa giảm giá thì
// lãi trước của Khuyến mãi phải bằng đúng lãi của Lãi sàn. Test ở mức sổ module vì module không import lẫn nhau.
import { calcKhuyenMai } from './khuyen-mai/calc';
import { calcLaiSan, type FeeItem, type LaiSanInput } from './lai-san/calc';
import { promoHandoff } from './lai-san/promo';

const FEE_SETS: Record<string, FeeItem[]> = {
  'phí trên giá bán': [
    { code: 'commission', type: 'percent', rate: 0.04, base: 'price' },
    { code: 'handling', type: 'fixed', amount: 3000 },
  ],
  'phí trên giá sau voucher': [{ code: 'transaction', type: 'percent', rate: 0.05, base: 'afterVoucher' }],
  'phí có mức trần đang chạm trần': [
    { code: 'commission', type: 'percent', rate: 0.04, base: 'price' },
    { code: 'service', type: 'percent', rate: 0.06, base: 'afterVoucher', cap: 5000 },
    { code: 'handling', type: 'fixed', amount: 3000 },
  ],
  'phí có mức trần chưa chạm trần': [{ code: 'service', type: 'percent', rate: 0.03, base: 'price', cap: 50000 }],
  'phí lẻ làm tròn từng dòng': [
    { code: 'a', type: 'percent', rate: 0.0333, base: 'price' },
    { code: 'b', type: 'percent', rate: 0.0177, base: 'afterVoucher' },
  ],
};

describe('Lãi sàn → Khuyến mãi: chưa giảm thì lãi trước bằng lãi Lãi sàn', () => {
  for (const [label, fees] of Object.entries(FEE_SETS)) {
    for (const [price, voucher] of [
      [100000, 0],
      [100000, 10000],
      [150000, 10000],
      [99999, 12345],
    ] as const) {
      it(`${label}, giá ${price}, voucher ${voucher}`, () => {
        const input: LaiSanInput = { price, cost: 50000, voucher, adsPerOrder: 7000, packaging: 2000, fees };
        const handoff = promoHandoff(input);
        const promo = calcKhuyenMai({ ...handoff, discount: { type: 'percent', value: 0 } });
        expect(promo.profitBefore).toBe(calcLaiSan(input).profit);
        expect(promo.profitAfter).toBe(calcLaiSan(input).profit);
        expect(handoff.fixedFee).toBeGreaterThanOrEqual(0);
      });
    }
  }

  it('ví dụ của review: giá 100.000, voucher 10.000, phí 5% sau voucher ra cùng lãi', () => {
    const input: LaiSanInput = { price: 100000, cost: 0, voucher: 10000, fees: FEE_SETS['phí trên giá sau voucher']! };
    expect(calcLaiSan(input).feeTotal).toBe(4500);
    const promo = calcKhuyenMai({ ...promoHandoff(input), discount: { type: 'percent', value: 0 } });
    expect(promo.profitBefore).toBe(calcLaiSan(input).profit);
  });
});
