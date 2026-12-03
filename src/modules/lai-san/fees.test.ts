import type { FeeRule } from '@/core/fee-table';

import { calcLaiSan } from './calc';
import { resolveFees } from './fees';

const info = (name: string) => ({ name, effectiveFrom: '2026-08-03' });
const TIKTOK: FeeRule[] = [
  { code: 'commission', ...info('Hoa hồng nền tảng'), type: 'percent', rate: 0.04, base: 'price' },
  { code: 'transaction', ...info('Phí giao dịch'), type: 'percent', rate: 0.06, base: 'price' },
  { code: 'handling', ...info('Phí xử lý đơn'), type: 'fixed', amount: 3000 },
];

describe('resolveFees (AC 6)', () => {
  it('không sửa gì thì dùng đúng mức mặc định, không dòng nào đã sửa', () => {
    const rows = resolveFees(TIKTOK, {});
    expect(rows.map((row) => row.fee)).toEqual(TIKTOK);
    expect(rows.map((row) => row.text)).toEqual(['4', '6', '3.000']);
    expect(rows.some((row) => row.edited)).toBe(false);
  });

  it('sửa một mức thì chỉ dòng đó đã sửa và phép tính dùng mức mới', () => {
    const rows = resolveFees(TIKTOK, { transaction: '5', handling: '0' });
    expect(rows.map((row) => row.edited)).toEqual([false, true, true]);
    const result = calcLaiSan({ price: 150000, cost: 70000, voucher: 10000, adsPerOrder: 12000, packaging: 3000, fees: rows.map((r) => r.fee) });
    // Phí giao dịch 5% của 150.000 = 7.500; phí xử lý 0: lãi = 37.000 + 1.500 + 3.000.
    expect(result.profit).toBe(41500);
  });

  it('gõ lại đúng mức mặc định thì không còn là đã sửa', () => {
    expect(resolveFees(TIKTOK, { commission: '4,0', handling: '3.000' }).some((row) => row.edited)).toBe(false);
  });

  it('ô sửa bỏ trống tính là 0', () => {
    const rows = resolveFees(TIKTOK, { commission: '' });
    expect(rows[0]?.fee).toMatchObject({ code: 'commission', type: 'percent', rate: 0, base: 'price' });
    expect(rows[0]?.edited).toBe(true);
  });

  it('giữ cơ sở tính phí của bảng phí khi sửa mức', () => {
    const rows = resolveFees([{ code: 'payment', ...info('Phí thanh toán'), type: 'percent', rate: 0.05, base: 'afterVoucher', cap: 9000 }], { payment: '2' });
    expect(rows[0]?.fee).toMatchObject({ code: 'payment', type: 'percent', rate: 0.02, base: 'afterVoucher', cap: 9000 });
  });
});
