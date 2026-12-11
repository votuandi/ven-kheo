import { documentTotal } from '@/core/document';

import {
  addFromPriceList,
  computeQuote,
  editLine,
  filterQuotes,
  formatQuoteNumber,
  newQuote,
  nextQuoteNumber,
  readCustomers,
  readPriceList,
  renumberDuplicates,
  setStatus,
  updatePriceItem,
} from './quote';
import { draftOf, fromRecordInputs, quoteDocument, receiptDocument, toRecordInputs } from './record';
import type { Customer, PriceItem, Quote } from './schema';
import { mergeTemplate, templateItems } from './templates';

const CLEAN: PriceItem = { id: 'clean', name: 'Vệ sinh máy lạnh treo tường', unit: 'máy', unitPrice: 150000 };
const GAS: PriceItem = { id: 'gas', name: 'Nạp gas R32', unit: 'lần', unitPrice: 350000 };
const CAP: PriceItem = { id: 'cap', name: 'Thay tụ quạt', unit: 'cái', unitPrice: 180000 };
const HOA: Customer = { id: 'hoa', name: 'Chị Hoa', phone: '0903 000 000', address: '12 Lê Văn Sỹ, Quận 3' };
const DAY = 86_400_000;
const ISSUED = Date.UTC(2026, 10, 11, 3);

/** Hành trình của story: chạm vệ sinh hai lần, nạp gas, thay tụ; giảm 30.000 đ. */
function journey(): Quote {
  let lines = addFromPriceList([], CLEAN);
  lines = addFromPriceList(lines, CLEAN);
  lines = addFromPriceList(lines, GAS);
  lines = addFromPriceList(lines, CAP);
  return { ...newQuote(12, ISSUED), customer: HOA, lines, discount: { kind: 'amount', value: 30000 } };
}

describe('Báo giá', () => {
  it('AC1: chạm từ bảng giá ra 2 × 150.000 + 350.000 + 180.000, giảm 30.000 đ còn 800.000 đ', () => {
    const quote = journey();
    expect(quote.lines.map((line) => line.quantity)).toEqual([2, 1, 1]);
    expect(computeQuote(quote)).toEqual({ subtotal: 830000, discount: 30000, total: 800000 });
  });

  it('AC2: sửa đơn giá trong báo giá không đổi bảng giá gốc; chỉ đổi khi chọn cập nhật', () => {
    const list = [CLEAN, GAS];
    const quote = journey();
    const lines = editLine(quote.lines, 1, { quantity: 1, unitPrice: 320000 });
    expect(lines[1]?.unitPrice).toBe(320000);
    expect(list).toEqual([CLEAN, GAS]);
    expect(quote.lines[1]?.unitPrice).toBe(350000);
    const updated = updatePriceItem(list, 'gas', 320000);
    expect(updated[1]).toEqual({ ...GAS, unitPrice: 320000 });
    expect(updated[0]).toBe(CLEAN);
    // Báo giá cũ đã lưu giữ đơn giá của nó khi bảng giá đổi.
    expect(fromRecordInputs(toRecordInputs(quote)).lines[1]?.unitPrice).toBe(350000);
  });

  it('chạm lại hạng mục đã sửa giá thì thêm dòng mới theo giá bảng giá', () => {
    const lines = addFromPriceList(editLine(addFromPriceList([], GAS), 0, { quantity: 1, unitPrice: 300000 }), GAS);
    expect(lines.map((line) => [line.quantity, line.unitPrice])).toEqual([
      [1, 300000],
      [1, 350000],
    ]);
  });

  it('AC3: số tăng liên tục, không cấp lại số của báo giá đã xóa', () => {
    expect(nextQuoteNumber(0, [])).toBe(1);
    expect(nextQuoteNumber(12, [10, 11])).toBe(13);
    // Đã xóa báo giá 12: bộ đếm vẫn nhớ 12 nên số tiếp theo là 13.
    expect(nextQuoteNumber(12, [10, 11])).not.toBe(12);
    // Khôi phục từ tệp có số lớn hơn bộ đếm: vẫn không trùng.
    expect(nextQuoteNumber(3, [20])).toBe(21);
    expect(formatQuoteNumber(12)).toBe('0012');
  });

  it('AC3: báo giá trùng số (nhân bản, khôi phục) thì bản tạo sau nhận số mới', () => {
    const { changes, lastIssued } = renumberDuplicates(
      [
        { id: 'a', number: 5, createdAt: 1 },
        { id: 'b', number: 5, createdAt: 2 },
        { id: 'c', number: 6, createdAt: 3 },
      ],
      8,
    );
    expect([...changes]).toEqual([['b', 9]]);
    expect(lastIssued).toBe(9);
    expect(renumberDuplicates([{ id: 'a', number: 1, createdAt: 1 }], 1).changes.size).toBe(0);
  });

  it('AC4: phiếu thu giữ nguyên hạng mục, giảm giá, tổng và ghi ngày thu', () => {
    const paidAt = ISSUED + 3 * DAY;
    const quote = setStatus(journey(), 'paid', paidAt);
    expect(quote).toMatchObject({ status: 'paid', paidAt });
    const receipt = receiptDocument(quote, quote.paidAt ?? 0);
    const original = quoteDocument(quote);
    expect(receipt.kind).toBe('receipt');
    expect(receipt.issuedAt).toBe(paidAt);
    expect(receipt.lines).toEqual(original.lines);
    expect(receipt.adjustments).toEqual(original.adjustments);
    expect(receipt.number).toBe('0012');
    expect(receipt.customer).toBe('Chị Hoa');
    expect(documentTotal(receipt)).toBe(800000);
    expect(receipt.note).toBe('Thu theo báo giá số 0012, ngày thu 14/11/2026.');
  });

  it('đổi trạng thái: giữ ngày thu khi đã thu, bỏ ngày thu khi rời trạng thái đã thu', () => {
    const paid = setStatus(journey(), 'paid', 5);
    expect(setStatus(paid, 'paid', 9).paidAt).toBe(5);
    expect(setStatus(paid, 'accepted', 9)).toMatchObject({ status: 'accepted', paidAt: null });
  });

  it('báo giá PDF ghi hạn hiệu lực và ghi chú, tổng bằng tổng báo giá', () => {
    const doc = quoteDocument({ ...journey(), note: 'Bảo hành 3 tháng.' });
    expect(doc).toMatchObject({ kind: 'quote', number: '0012', customer: 'Chị Hoa', issuedAt: ISSUED });
    expect(doc.lines[0]).toEqual({ name: 'Vệ sinh máy lạnh treo tường', quantity: 2, amount: 300000 });
    expect(doc.adjustments).toEqual([{ label: 'Giảm giá', amount: -30000 }]);
    expect(documentTotal(doc)).toBe(800000);
    expect(doc.note).toBe('Báo giá có hiệu lực đến 18/11/2026. Bảo hành 3 tháng.');
  });

  it('AC5: lọc theo trạng thái và tìm theo tên khách, không phân biệt dấu', () => {
    const items = [
      { id: '1', quote: { ...journey(), status: 'sent' as const } },
      { id: '2', quote: { ...journey(), customer: { ...HOA, id: 'lan', name: 'Anh Lân' } } },
      { id: '3', quote: { ...journey(), customer: null } },
    ];
    expect(filterQuotes(items, null, '').map((item) => item.id)).toEqual(['1', '2', '3']);
    expect(filterQuotes(items, 'sent', '').map((item) => item.id)).toEqual(['1']);
    expect(filterQuotes(items, null, 'hoa').map((item) => item.id)).toEqual(['1']);
    expect(filterQuotes(items, null, 'LAN').map((item) => item.id)).toEqual(['2']);
    expect(filterQuotes(items, 'draft', 'hoa')).toEqual([]);
  });

  it('bản ghi lưu số đã nhập và mở lại đủ; tên là tên khách, con số chính là tổng', () => {
    const quote = setStatus(journey(), 'paid', ISSUED + DAY);
    expect(fromRecordInputs(toRecordInputs(quote))).toEqual(quote);
    const percent = { ...newQuote(3, ISSUED), discount: { kind: 'percent' as const, value: 0.1 } };
    expect(fromRecordInputs(toRecordInputs(percent))).toEqual(percent);
    const draft = draftOf(quote);
    expect(draft).toMatchObject({ moduleId: 'bao-gia', name: 'Chị Hoa', detail: 'Số 0012 · Đã thu tiền', headline: { value: 800000, kind: 'amount' } });
    expect(draftOf(newQuote(7, 0)).name).toBe('Báo giá 0007');
  });

  it('đọc bảng giá và danh bạ hỏng thì bỏ dòng hỏng', () => {
    expect(readPriceList([CLEAN, { id: 'x' }, null, { ...GAS, unitPrice: -1 }])).toEqual([CLEAN]);
    expect(readPriceList('hỏng')).toEqual([]);
    expect(readCustomers([HOA, { id: 'y', name: 'Anh Tú' }, { name: 'thiếu mã' }])).toEqual([HOA, { id: 'y', name: 'Anh Tú', phone: '', address: '' }]);
  });

  it('bộ mẫu theo nghề thêm hạng mục có giá, thêm lại không trùng và giữ giá đã sửa', () => {
    const items = templateItems('dien-lanh');
    expect(items[0]).toEqual({ id: 'mau-dien-lanh-cleanWall', name: 'Vệ sinh máy lạnh treo tường', unit: 'máy', unitPrice: 150000 });
    const edited = updatePriceItem(mergeTemplate([], 'dien-lanh'), 'mau-dien-lanh-cleanWall', 170000);
    const again = mergeTemplate(edited, 'dien-lanh');
    expect(again).toHaveLength(items.length);
    expect(again[0]?.unitPrice).toBe(170000);
    expect(mergeTemplate(again, 'son-sua')).toHaveLength(items.length + templateItems('son-sua').length);
  });
});
