import { bundledFeeTable, formatFeeDate, parseFeeTable } from '@/core/fee-table';

describe('bảng phí đóng gói sẵn', () => {
  it('có ba sàn và còn đánh dấu số minh họa', () => {
    expect(bundledFeeTable.platforms.map((p) => p.id)).toEqual(['shopee', 'tiktok', 'lazada']);
    expect(bundledFeeTable.sample).toBe(true);
  });

  it('TikTok Shop khớp mức phí minh họa của US-03 AC 1', () => {
    const tiktok = bundledFeeTable.platforms.find((p) => p.id === 'tiktok');
    expect(tiktok?.fees).toEqual([
      { code: 'commission', type: 'percent', rate: 0.04, base: 'price' },
      { code: 'transaction', type: 'percent', rate: 0.06, base: 'price' },
      { code: 'handling', type: 'fixed', amount: 3000 },
    ]);
  });
});

describe('parseFeeTable', () => {
  const valid = {
    version: 1,
    sample: false,
    updatedAt: '2026-08-03',
    platforms: [{ id: 'shopee', name: 'Shopee', fees: [{ code: 'handling', type: 'fixed', amount: 0 }] }],
  };

  it('đọc bảng hợp lệ', () => {
    expect(parseFeeTable(valid).platforms[0]?.fees).toEqual([{ code: 'handling', type: 'fixed', amount: 0 }]);
  });

  it.each([
    ['tỷ lệ từ 100% trở lên', { code: 'a', type: 'percent', rate: 1, base: 'price' }],
    ['cơ sở tính lạ', { code: 'a', type: 'percent', rate: 0.1, base: 'total' }],
    ['phí cố định lẻ đồng', { code: 'a', type: 'fixed', amount: 1.5 }],
    ['phí cố định âm', { code: 'a', type: 'fixed', amount: -1 }],
  ])('từ chối %s', (_, fee) => {
    expect(() => parseFeeTable({ ...valid, platforms: [{ id: 'x', name: 'X', fees: [fee] }] })).toThrow();
  });

  it('từ chối ngày sai dạng và mã sàn trùng', () => {
    expect(() => parseFeeTable({ ...valid, updatedAt: '03/08/2026' })).toThrow();
    expect(() => parseFeeTable({ ...valid, platforms: [...valid.platforms, ...valid.platforms] })).toThrow();
  });
});

describe('formatFeeDate', () => {
  it('đổi YYYY-MM-DD thành dd/mm/yyyy, không lệch theo múi giờ', () => {
    expect(formatFeeDate('2026-08-03')).toBe('03/08/2026');
    expect(formatFeeDate('2026-01-01')).toBe('01/01/2026');
  });
});
