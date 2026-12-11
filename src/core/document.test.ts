import {
  documentFileName,
  documentHtml,
  documentTotal,
  documentTransferContent,
  documentView,
  fromDocumentParams,
  toDocumentParams,
  type BusinessDocument,
  type DocumentKind,
} from '@/core/document';
import { formatMoney } from '@/core/money';
import type { SellerProfile } from '@/core/seller-profile';
import { parseEmv } from '@/core/vietqr';

const issuedAt = new Date(2026, 10, 11).getTime();

const quote: BusinessDocument = {
  kind: 'quote',
  number: '0012',
  issuedAt,
  customer: 'Chị Hoa',
  lines: [
    { name: 'Vệ sinh máy lạnh treo tường', quantity: 2, amount: 300000 },
    { name: 'Nạp gas R32', quantity: 1, amount: 350000 },
    { name: 'Thay tụ quạt', quantity: 1, amount: 180000 },
  ],
  adjustments: [{ label: 'Giảm giá', amount: -30000 }],
  note: 'Báo giá có hiệu lực đến 18/11/2026.',
};

const profile: SellerProfile = {
  name: 'Điện lạnh Minh Tâm',
  phone: '0909 000 000',
  address: 'Quận 3, TP. Hồ Chí Minh',
  logo: 'data:image/jpeg;base64,AAAA',
  bank: { bin: '970436', accountNumber: '0011001234567', accountName: 'NGUYEN MINH TAM' },
};

const colors = { paper: '#fff', paperRule: '#eee', text: '#000', textSecondary: '#555', logoFill: '#ddd' };

const qrAmount = (payload: string) => Number(parseEmv(payload).get('54'));

describe('documentView', () => {
  it('dựng phiếu báo giá như mockup 15', () => {
    const view = documentView(quote, profile, { branding: false });
    expect(view.title).toBe('BÁO GIÁ');
    expect(view.meta).toBe('Số 0012 · 11/11/2026');
    expect(view.customer).toBe('Khách hàng: Chị Hoa');
    expect(view.seller).toEqual({ name: 'Điện lạnh Minh Tâm', contact: '0909 000 000 · Quận 3, TP. Hồ Chí Minh', logo: null });
    expect(view.lines.map((line) => [line.name, line.quantity, line.amount])).toEqual([
      ['Vệ sinh máy lạnh treo tường', '2', '300.000'],
      ['Nạp gas R32', '1', '350.000'],
      ['Thay tụ quạt', '1', '180.000'],
    ]);
    expect(view.summary.map((row) => [row.label, row.amount])).toEqual([
      ['Tạm tính', '830.000'],
      ['Giảm giá', '−30.000'],
    ]);
    expect(view.totalText).toBe('800.000 đ');
    expect(view.payment?.bankLine).toBe('Vietcombank · 0011001234567');
    expect(view.payment?.contentLine).toBe('Nội dung: BG0012 Chi Hoa');
    expect(view.footer).toBe('Tạo bằng Vén Khéo');
  });

  it('AC 4: số tiền trên mã QR luôn bằng tổng tiền trên chứng từ', () => {
    const cases: BusinessDocument[] = [
      quote,
      { ...quote, adjustments: undefined },
      { ...quote, adjustments: [{ label: 'Phụ phí', amount: 15000 }, { label: 'Giảm', amount: -1 }] },
      { kind: 'rent', number: '3', issuedAt, customer: 'P101', lines: [{ name: 'Tiền phòng', quantity: 1, amount: 2500000 }, { name: 'Điện 120 kWh', quantity: 120, amount: 420000 }] },
      { kind: 'receipt', number: '7', issuedAt, lines: [{ name: 'Công sửa', quantity: 1, amount: 999999999 }] },
    ];
    for (const doc of cases) {
      const view = documentView(doc, profile, { branding: false });
      expect(view.payment).not.toBeNull();
      expect(view.payment?.amount).toBe(documentTotal(doc));
      expect(qrAmount(view.payment?.payload ?? '')).toBe(view.total);
      expect(view.totalText).toBe(formatMoney(qrAmount(view.payment?.payload ?? '')));
    }
  });

  it('AC 3: chưa có tài khoản ngân hàng thì vẫn dựng được phiếu, không có mã QR', () => {
    const view = documentView(quote, { ...profile, bank: null }, { branding: false });
    expect(view.payment).toBeNull();
    expect(view.totalText).toBe('800.000 đ');
    const html = documentHtml(view, colors);
    expect(html).not.toContain('<svg');
    expect(html).toContain('800.000 đ');
  });

  it('chưa có hồ sơ thì in chỗ để tên, không có mã QR', () => {
    const view = documentView(quote, null, { branding: false });
    expect(view.seller.name).toBe('Tên cửa hàng của bạn');
    expect(view.payment).toBeNull();
  });

  it('không có gì phải trả thì không có mã QR', () => {
    const view = documentView({ ...quote, adjustments: [{ label: 'Giảm giá', amount: -830000 }] }, profile, { branding: false });
    expect(view.payment).toBeNull();
  });

  it('gói trả phí bỏ dòng chân trang và in logo riêng', () => {
    const view = documentView(quote, profile, { branding: true });
    expect(view.footer).toBeNull();
    expect(view.seller.logo).toBe(profile.logo);
    expect(documentHtml(view, colors)).not.toContain('Tạo bằng Vén Khéo');
  });

  it('mỗi loại chứng từ chỉ khác mẫu', () => {
    const kinds: Record<DocumentKind, [string, string, string]> = {
      quote: ['BÁO GIÁ', 'BG0012 Chi Hoa', 'bao-gia-0012.pdf'],
      receipt: ['PHIẾU THU', 'PT0012 Chi Hoa', 'phieu-thu-0012.pdf'],
      rent: ['PHIẾU THU TIỀN TRỌ', 'TT0012 Chi Hoa', 'phieu-thu-tien-tro-0012.pdf'],
      debt: ['GIẤY NHẮC NỢ', 'NO0012 Chi Hoa', 'giay-nhac-no-0012.pdf'],
    };
    for (const [kind, [title, content, file]] of Object.entries(kinds) as [DocumentKind, [string, string, string]][]) {
      const doc = { ...quote, kind };
      expect(documentView(doc, profile, { branding: false }).title).toBe(title);
      expect(documentTransferContent(doc)).toBe(content);
      expect(documentFileName(doc)).toBe(file);
    }
    expect(documentView({ ...quote, kind: 'rent' }, profile, { branding: false }).customer).toBe('Người thuê: Chị Hoa');
    expect(documentView({ ...quote, kind: 'debt' }, profile, { branding: false }).customer).toBe('Gửi: Chị Hoa');
  });
});

describe('documentHtml', () => {
  it('AC 1: giữ nguyên tiếng Việt có dấu, khai báo UTF-8 và khổ A5', () => {
    const html = documentHtml(documentView(quote, profile, { branding: false }), colors);
    expect(html).toContain('<meta charset="utf-8"/>');
    expect(html).toContain('size:A5 portrait');
    expect(html).toContain('Vệ sinh máy lạnh treo tường');
    expect(html).toContain('Điện lạnh Minh Tâm');
    expect(html).toContain('<svg');
  });

  it('thoát ký tự HTML trong chữ người dùng nhập', () => {
    const html = documentHtml(documentView({ ...quote, customer: '<b>A&B</b>' }, profile, { branding: false }), colors);
    expect(html).toContain('&lt;b&gt;A&amp;B&lt;/b&gt;');
    expect(html).not.toContain('<b>A');
  });
});

describe('tham số điều hướng', () => {
  it('đọc lại đúng chứng từ đã gửi', () => {
    expect(fromDocumentParams(toDocumentParams(quote))).toEqual(quote);
  });

  it('từ chối dữ liệu sai dạng', () => {
    expect(fromDocumentParams({})).toBeNull();
    expect(fromDocumentParams({ document: '{' })).toBeNull();
    expect(fromDocumentParams({ document: JSON.stringify({ ...quote, kind: 'x' }) })).toBeNull();
    expect(fromDocumentParams({ document: JSON.stringify({ ...quote, lines: [{ name: 'a', quantity: 1, amount: 1.5 }] }) })).toBeNull();
  });
});
