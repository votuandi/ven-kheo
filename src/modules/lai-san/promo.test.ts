import { promoHandoff } from './promo';

describe('promoHandoff', () => {
  it('phí phần trăm thành một tỷ lệ; phí cố định, voucher và phần voucher trừ khỏi cơ sở phí thành một khoản', () => {
    const handoff = promoHandoff(
      {
        price: 150000,
        cost: 70000,
        voucher: 10000,
        packaging: 3000,
        fees: [
          { code: 'commission', type: 'percent', rate: 0.04, base: 'price' },
          { code: 'transaction', type: 'percent', rate: 0.06, base: 'afterVoucher' },
          { code: 'handling', type: 'fixed', amount: 3000 },
        ],
      },
      'TikTok Shop',
      'Áo thun',
    );
    expect(handoff).toEqual({ name: 'Áo thun', platform: 'TikTok Shop', price: 150000, cost: 70000, percentFees: 0.1, fixedFee: 12400, adsPerOrder: 0, packaging: 3000 });
  });
});
