import { bundledFeeTable } from '@/core/fee-table';
import { tiktokCommissionChange } from '@/test/fee-tables';

import { fromRecordInputs, summarizeRecord, toRecordInputs } from './record';
import { EMPTY_TEXTS } from './schema';

const texts = { ...EMPTY_TEXTS, price: '150.000', cost: '70.000', voucher: '10.000', adsPerOrder: '12.000', packaging: '3.000' };

describe('bản ghi Lãi sàn', () => {
  it('lưu đủ số đã nhập, sàn và mức phí đã sửa của sàn đang chọn; đọc lại ra đúng như cũ', () => {
    const inputs = toRecordInputs('tiktok', texts, { commission: '3', handling: '2.000' });
    expect(inputs).toEqual({
      platform: 'tiktok',
      price: 150000,
      cost: 70000,
      voucher: 10000,
      adsPerOrder: 12000,
      packaging: 3000,
      'fee.commission': '3',
      'fee.handling': '2.000',
    });
    expect(fromRecordInputs(inputs)).toEqual({
      platformId: 'tiktok',
      texts,
      overrides: { commission: '3', handling: '2.000' },
    });
  });

  it('ô bỏ trống không lưu và đọc lại vẫn trống', () => {
    const inputs = toRecordInputs('shopee', { ...EMPTY_TEXTS, price: '150.000' }, {});
    expect(inputs).toEqual({ platform: 'shopee', price: 150000 });
    expect(fromRecordInputs(inputs).texts).toEqual({ ...EMPTY_TEXTS, price: '150.000' });
  });

  it('AC 2: con số chính tính lại từ số đã nhập bằng bảng phí hiện hành', () => {
    const inputs = toRecordInputs('tiktok', texts, {});
    expect(summarizeRecord(inputs, bundledFeeTable)).toEqual({ value: 37000, kind: 'profit' });
    // Hoa hồng TikTok Shop lên 5%: lãi giảm 1.500.
    expect(summarizeRecord(inputs, tiktokCommissionChange().table)).toEqual({ value: 35500, kind: 'profit' });
    // Mức người dùng đã sửa vẫn được dùng.
    expect(summarizeRecord(toRecordInputs('tiktok', texts, { commission: '4' }), tiktokCommissionChange().table).value).toBe(37000);
  });
});
