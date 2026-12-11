import { fromAdsParams, fromCostsParams, fromPriceParams, fromQuoteLineParams, fromQuoteLinesParams, toAdsParams, toCostsParams, toPriceParams, toQuoteLineParams, toQuoteLinesParams, type CostsHandoff } from '@/core/handoff';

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

describe('tham số Lãi sàn → Quảng cáo (US-06)', () => {
  it('đi rồi về giữ nguyên, kể cả lãi âm', () => {
    const ads = { name: 'Áo thun cổ tròn', price: 150000, profitBeforeAds: 49000 };
    expect(fromAdsParams(toAdsParams(ads))).toEqual(ads);
    expect(fromAdsParams(toAdsParams({ price: 150000, profitBeforeAds: -2000 }))).toEqual({ price: 150000, profitBeforeAds: -2000 });
  });

  it('thiếu hoặc sai dạng thì trả null', () => {
    expect(fromAdsParams(undefined)).toBeNull();
    expect(fromAdsParams({ id: 'quang-cao' })).toBeNull();
    expect(fromAdsParams({ price: '150000', profitBeforeAds: 'abc' })).toBeNull();
    expect(fromAdsParams({ price: '-1', profitBeforeAds: '100' })).toBeNull();
  });
});

describe('tham số Giá handmade → Lãi sàn (US-07)', () => {
  it('đi rồi về giữ nguyên', () => {
    const price = { name: 'Nến thơm 200 g', price: 213000, cost: 106700 };
    expect(fromPriceParams(toPriceParams(price))).toEqual(price);
    expect(fromPriceParams(toPriceParams({ price: 0, cost: 0 }))).toEqual({ price: 0, cost: 0 });
  });

  it('thiếu hoặc sai dạng thì trả null', () => {
    expect(fromPriceParams(undefined)).toBeNull();
    expect(fromPriceParams({ id: 'lai-san' })).toBeNull();
    expect(fromPriceParams({ price: '213000', cost: '1,5' })).toBeNull();
    expect(fromPriceParams({ price: '-1', cost: '100' })).toBeNull();
  });
});

describe('tham số Giá công freelancer → Báo giá (US-18)', () => {
  it('đi rồi về giữ nguyên', () => {
    const line = { name: 'Thiết kế logo quán cà phê', unit: 'dự án', unitPrice: 8280000 };
    expect(fromQuoteLineParams(toQuoteLineParams(line))).toEqual(line);
  });

  it('thiếu tên hoặc giá sai dạng thì trả null', () => {
    expect(fromQuoteLineParams(undefined)).toBeNull();
    expect(fromQuoteLineParams({ id: 'bao-gia' })).toBeNull();
    expect(fromQuoteLineParams({ lineName: '  ', linePrice: '100' })).toBeNull();
    expect(fromQuoteLineParams({ lineName: 'Logo', linePrice: '1,5' })).toBeNull();
    expect(fromQuoteLineParams({ lineName: 'Logo', linePrice: '-1' })).toBeNull();
  });
});

describe('tham số nhiều hạng mục: Dự toán sửa nhà → Báo giá (US-19)', () => {
  const lines = [
    { name: 'Gạch lát nền 60 × 60 cm', unit: 'hộp', quantity: 15, unitPrice: 320000 },
    { name: 'Cát', unit: 'm³', quantity: 1.8, unitPrice: 350000 },
  ];

  it('đi rồi về giữ nguyên, kể cả số lượng có phần lẻ', () => {
    expect(fromQuoteLinesParams(toQuoteLinesParams(lines))).toEqual(lines);
  });

  it('một hạng mục kiểu cũ (Giá công freelancer) vẫn đọc được', () => {
    const line = { name: 'Logo', unit: 'dự án', unitPrice: 100 };
    expect(fromQuoteLinesParams(toQuoteLineParams(line))).toEqual([line]);
  });

  it('bỏ hạng mục hỏng; không còn hạng mục nào thì trả null', () => {
    expect(fromQuoteLinesParams({ quoteLines: JSON.stringify([...lines, { name: '', unitPrice: 1 }, { name: 'X', unitPrice: -1 }]) })).toEqual(lines);
    expect(fromQuoteLinesParams({ quoteLines: '[{"name":"X","unitPrice":1,"quantity":-2}]' })).toBeNull();
    expect(fromQuoteLinesParams({ quoteLines: 'không phải JSON' })).toBeNull();
    expect(fromQuoteLinesParams({ quoteLines: '{}' })).toBeNull();
    expect(fromQuoteLinesParams(undefined)).toBeNull();
  });
});
