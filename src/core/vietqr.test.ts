import { banks, findBank } from '@/core/banks';
import { crc16, parseEmv, transferContent, vietQrPayload } from '@/core/vietqr';

describe('crc16', () => {
  it('khớp giá trị kiểm của CRC-16/CCITT-FALSE', () => {
    expect(crc16('123456789')).toBe('29B1');
  });
});

describe('transferContent', () => {
  it('bỏ dấu tiếng Việt, đổi đ thành d, giữ chữ, số và khoảng trắng', () => {
    expect(transferContent('BG0012 Chị Hoa')).toBe('BG0012 Chi Hoa');
    expect(transferContent('Đặng Đức #1')).toBe('Dang Duc 1');
  });

  it('gộp khoảng trắng và cắt còn 25 ký tự', () => {
    expect(transferContent('  PT0001   Anh   Nguyễn Văn Trường Giang  ')).toBe('PT0001 Anh Nguyen Van Tru');
    expect(transferContent('  PT0001   Anh   Nguyễn Văn Trường Giang  ')).toHaveLength(25);
  });
});

describe('vietQrPayload', () => {
  const account = { bin: '970436', accountNumber: '0011001234567' };

  it('dựng chuỗi EMVCo theo chuẩn VietQR chuyển tiền tới tài khoản', () => {
    const payload = vietQrPayload({ ...account, amount: 800000, content: 'BG0012 Chi Hoa' });
    expect(payload).toBe(
      '000201010212' +
        '3857' + '0010A000000727' + '0127' + '0006970436' + '01130011001234567' + '0208QRIBFTTA' +
        '5303704' + '5406800000' + '5802VN' + '6218' + '0814BG0012 Chi Hoa' +
        '6304' + crc16(payload.slice(0, -4)),
    );
    expect(payload.endsWith(crc16(payload.slice(0, -4)))).toBe(true);
  });

  it('ghi số tiền và nội dung đúng như đầu vào khi đọc lại', () => {
    const payload = vietQrPayload({ ...account, amount: 1234567, content: 'TT0003 P101' });
    const fields = parseEmv(payload);
    expect(fields.get('54')).toBe('1234567');
    expect(fields.get('58')).toBe('VN');
    expect(fields.get('53')).toBe('704');
    const merchant = parseEmv(fields.get('38') ?? '');
    expect(merchant.get('00')).toBe('A000000727');
    const beneficiary = parseEmv(merchant.get('01') ?? '');
    expect(beneficiary.get('00')).toBe('970436');
    expect(beneficiary.get('01')).toBe('0011001234567');
    expect(parseEmv(fields.get('62') ?? '').get('08')).toBe('TT0003 P101');
    expect(fields.get('63')).toBe(crc16(payload.slice(0, -4)));
  });

  it('bỏ trường nội dung khi nội dung trống', () => {
    const fields = parseEmv(vietQrPayload({ ...account, amount: 50000, content: '' }));
    expect(fields.has('62')).toBe(false);
  });

  it('từ chối số tiền không phải số nguyên đồng dương và tài khoản sai dạng', () => {
    expect(() => vietQrPayload({ ...account, amount: 0, content: 'x' })).toThrow();
    expect(() => vietQrPayload({ ...account, amount: 1000.5, content: 'x' })).toThrow();
    expect(() => vietQrPayload({ ...account, accountNumber: '12 34', amount: 1000, content: 'x' })).toThrow();
    expect(() => vietQrPayload({ bin: '97', accountNumber: '123456', amount: 1000, content: 'x' })).toThrow();
  });
});

describe('banks', () => {
  it('mỗi ngân hàng có mã BIN 6 chữ số, không trùng', () => {
    const bins = banks.map((bank) => bank.bin);
    expect(new Set(bins).size).toBe(bins.length);
    for (const bin of bins) expect(bin).toMatch(/^\d{6}$/);
    expect(findBank('970436')?.shortName).toBe('Vietcombank');
    expect(findBank('000000')).toBeUndefined();
  });
});
