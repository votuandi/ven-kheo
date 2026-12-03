import { bundledFeeTable, formatFeeDate, parseFeeTable } from '@/core/fee-table';

describe('bảng phí đóng gói sẵn', () => {
  it('có ba sàn và còn đánh dấu số minh họa', () => {
    expect(bundledFeeTable.platforms.map((p) => p.id)).toEqual(['shopee', 'tiktok', 'lazada']);
    expect(bundledFeeTable.sample).toBe(true);
  });

  it('TikTok Shop khớp mức phí minh họa của US-03 AC 1', () => {
    const tiktok = bundledFeeTable.platforms.find((p) => p.id === 'tiktok');
    expect(tiktok?.fees).toEqual([
      { code: 'commission', name: 'Hoa hồng nền tảng', type: 'percent', rate: 0.04, base: 'price', effectiveFrom: '2026-07-03' },
      { code: 'transaction', name: 'Phí giao dịch', type: 'percent', rate: 0.06, base: 'price', effectiveFrom: '2026-05-09' },
      { code: 'handling', name: 'Phí xử lý đơn', type: 'fixed', amount: 3000, effectiveFrom: '2025-10-27' },
    ]);
  });
});

describe('parseFeeTable', () => {
  const valid = {
    version: 1,
    sample: false,
    updatedAt: '2026-08-03',
    platforms: [{ id: 'shopee', name: 'Shopee', fees: [{ code: 'handling', name: 'Phí xử lý đơn', type: 'fixed', amount: 0, effectiveFrom: '2026-08-03' }] }],
  };
  const info = { name: 'Phí A', effectiveFrom: '2026-08-03' };

  it('đọc bảng hợp lệ', () => {
    expect(parseFeeTable(valid).platforms[0]?.fees).toEqual([{ code: 'handling', name: 'Phí xử lý đơn', type: 'fixed', amount: 0, effectiveFrom: '2026-08-03' }]);
  });

  it('đọc mức trần và bỏ qua trường lạ', () => {
    const fee = { code: 'xtra', ...info, type: 'percent', rate: 0.05, base: 'price', cap: 50000, optional: true };
    expect(parseFeeTable({ ...valid, platforms: [{ id: 'x', name: 'X', fees: [fee] }] }).platforms[0]?.fees[0]).toEqual({
      code: 'xtra',
      ...info,
      type: 'percent',
      rate: 0.05,
      base: 'price',
      cap: 50000,
    });
  });

  it.each([
    ['tỷ lệ từ 100% trở lên', { code: 'a', ...info, type: 'percent', rate: 1, base: 'price' }],
    ['cơ sở tính lạ', { code: 'a', ...info, type: 'percent', rate: 0.1, base: 'total' }],
    ['mức trần lẻ đồng', { code: 'a', ...info, type: 'percent', rate: 0.1, base: 'price', cap: 0.5 }],
    ['phí cố định lẻ đồng', { code: 'a', ...info, type: 'fixed', amount: 1.5 }],
    ['phí cố định âm', { code: 'a', ...info, type: 'fixed', amount: -1 }],
    ['thiếu tên hiển thị', { code: 'a', effectiveFrom: '2026-08-03', type: 'fixed', amount: 0 }],
    ['thiếu ngày áp dụng', { code: 'a', name: 'Phí A', type: 'fixed', amount: 0 }],
    ['ngày áp dụng không có thật', { code: 'a', name: 'Phí A', effectiveFrom: '2026-02-30', type: 'fixed', amount: 0 }],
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
