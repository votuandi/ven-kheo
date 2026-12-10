import { CSV_BOM, recordsToCsv } from '@/core/csv';
import type { SavedRecord } from '@/core/records';

const record = (extra: Partial<SavedRecord>): SavedRecord => ({
  id: 'r',
  moduleId: 'lai-san',
  name: 'Áo thun',
  createdAt: 0,
  savedAt: 0,
  inputs: {},
  headline: { value: 37000, kind: 'profit' },
  ...extra,
});

const columns = { name: 'Tên', module: 'Công cụ', detail: 'Chi tiết', result: 'Kết quả (đồng)', savedAt: 'Ngày lưu' };
const toCsv = (records: SavedRecord[]) =>
  recordsToCsv(records, { columns, moduleTitle: (id) => (id === 'lai-san' ? 'Lãi sàn' : id), formatDate: () => '10/12/2026' });

describe('xuất CSV', () => {
  it('AC7: mở đầu bằng BOM UTF-8 để Excel đọc đúng tiếng Việt có dấu, dòng ngăn bằng CRLF', () => {
    const csv = toCsv([record({ name: 'Nến thơm hương sả chanh', detail: 'Shopee' })]);
    expect(csv.startsWith(CSV_BOM)).toBe(true);
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Tên,Công cụ,Chi tiết,Kết quả (đồng),Ngày lưu',
      'Nến thơm hương sả chanh,Lãi sàn,Shopee,37000,10/12/2026',
      '',
    ]);
  });

  it('AC7: dấu phẩy, nháy kép và xuống dòng trong tên được bọc nháy đúng chuẩn', () => {
    const csv = toCsv([record({ name: 'Áo "đẹp", size M\nmàu đỏ' })]);
    expect(csv).toContain('"Áo ""đẹp"", size M\nmàu đỏ",Lãi sàn');
  });

  it('số tiền là số nguyên đồng, kể cả số âm, không dấu ngăn nghìn', () => {
    expect(toCsv([record({ headline: { value: -1250000, kind: 'profit' } })])).toContain(',-1250000,');
  });

  it('tên bắt đầu bằng dấu công thức được giữ là chữ', () => {
    expect(toCsv([record({ name: '=HYPERLINK("x")' })])).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
