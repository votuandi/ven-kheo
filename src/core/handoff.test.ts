import { fromCostsParams, toCostsParams, type CostsHandoff } from '@/core/handoff';

const handoff: CostsHandoff = {
  name: 'Áo thun cổ tròn',
  platform: 'TikTok Shop',
  price: 150000,
  cost: 70000,
  percentFees: 0.1,
  fixedFee: 3000,
  adsPerOrder: 12000,
  packaging: 3000,
};

describe('tham số chuyển giá và chi phí giữa module', () => {
  it('dựng rồi đọc lại ra đúng dữ liệu', () => {
    expect(fromCostsParams(toCostsParams(handoff))).toEqual(handoff);
    const { name: _n, platform: _p, ...bare } = handoff;
    expect(fromCostsParams(toCostsParams(bare))).toEqual(bare);
  });

  it('không có tham số, thiếu hoặc sai dạng một số thì trả null', () => {
    expect(fromCostsParams(undefined)).toBeNull();
    expect(fromCostsParams({})).toBeNull();
    const params = toCostsParams(handoff);
    expect(fromCostsParams({ ...params, price: 'abc' })).toBeNull();
    expect(fromCostsParams({ ...params, cost: '-1' })).toBeNull();
    expect(fromCostsParams({ ...params, cost: '1.5' })).toBeNull();
    expect(fromCostsParams({ ...params, percentFees: '1' })).toBeNull();
    const { packaging: _drop, ...missing } = params;
    expect(fromCostsParams(missing)).toBeNull();
  });
});
