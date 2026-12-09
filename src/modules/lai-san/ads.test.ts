import { adsHandoff } from './ads';
import { calcLaiSan, type LaiSanInput } from './calc';

describe('Lãi sàn → Quảng cáo (US-06)', () => {
  const input: LaiSanInput = {
    price: 150000,
    cost: 70000,
    voucher: 10000,
    adsPerOrder: 12000,
    packaging: 3000,
    fees: [
      { code: 'commission', type: 'percent', rate: 0.1, base: 'price' },
      { code: 'handling', type: 'fixed', amount: 3000 },
    ],
  };

  it('lãi trước quảng cáo bằng lãi Lãi sàn cộng lại khoản quảng cáo đã trừ', () => {
    const handoff = adsHandoff(input, 'Áo thun cổ tròn');
    expect(handoff).toEqual({ name: 'Áo thun cổ tròn', price: 150000, profitBeforeAds: 49000 });
    expect(handoff.profitBeforeAds).toBe(calcLaiSan(input).profit + 12000);
  });

  it('đã lỗ trước quảng cáo thì chuyển số âm', () => {
    expect(adsHandoff({ ...input, cost: 140000 }).profitBeforeAds).toBe(-21000);
  });
});
