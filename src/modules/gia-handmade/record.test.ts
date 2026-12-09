import type { SavedRecord } from '@/core/records';

import { applyItem, productsUsing, readLibrary, repricedDraft, searchLibrary, upsertLibrary } from './library';
import { computeGiaHandmade, draftOf, fromRecordInputs, readSettings, rememberField, textsFromSettings, toRecordInputs } from './record';
import { DEFAULT_TEXTS, type GiaHandmadeState, type LibraryItem, type MaterialLine } from './schema';

const line = (materialId: string, name: string, packPrice: number, packSize: number, packUnit: MaterialLine['packUnit'], used: number, usedUnit = packUnit): MaterialLine => ({
  materialId,
  name,
  packPrice,
  packSize,
  packUnit,
  used,
  usedUnit,
});

// Hành trình của story: 4 vật tư 77.000 đ, 20 phút ở 60.000 đ mỗi giờ.
const CANDLE: GiaHandmadeState = {
  lines: [
    line('wax', 'Sáp đậu nành', 120000, 1, 'kg', 200, 'g'),
    line('oil', 'Tinh dầu', 200000, 100, 'ml', 15),
    line('jar', 'Hũ thủy tinh', 18000, 1, 'cai', 1),
    line('wick', 'Bấc và nhãn', 5000, 1, 'cai', 1),
  ],
  texts: { ...DEFAULT_TEXTS, laborMinutes: '20', laborRate: '60.000' },
};

describe('Giá handmade: trạng thái màn hình', () => {
  it('hành trình của story ra đúng số của AC 1', () => {
    expect(computeGiaHandmade(CANDLE)).toMatchObject({ materialTotal: 77000, unitCost: 106700, wholesalePrice: 160000, retailPrice: 213000 });
  });

  it('lưu rồi mở lại giữ nguyên số đã nhập', () => {
    const inputs = toRecordInputs(CANDLE);
    expect(inputs).toMatchObject({ laborMinutes: 20, laborRate: 60000, overhead: 0.1, wholesaleFactor: 1.5, retailFactor: 2 });
    expect(fromRecordInputs(inputs)).toEqual(CANDLE);
  });

  it('bản ghi hỏng thì mở với mặc định, bỏ dòng hỏng', () => {
    const state = fromRecordInputs({ materials: JSON.stringify([{ name: 'x' }, CANDLE.lines[0]]), overhead: 'abc' });
    expect(state.lines).toEqual([CANDLE.lines[0]]);
    expect(state.texts).toEqual(DEFAULT_TEXTS);
    expect(fromRecordInputs({ materials: '{oops' }).lines).toEqual([]);
  });

  it('bản ghi: giá lẻ là con số chính, chi tiết là giá vốn', () => {
    const draft = draftOf('Nến thơm 200 g', CANDLE);
    expect(draft.headline).toEqual({ value: 213000, kind: 'amount' });
    expect(draft.detail).toBe('Giá vốn 106.700 đ');
  });
});

describe('Giá handmade: nhớ cho sản phẩm sau (AC 8)', () => {
  it('sản phẩm mới lấy giá công, chi phí chung và hệ số đã nhớ', () => {
    const texts = textsFromSettings(readSettings({ laborRate: 60000, overhead: 0.125, wholesaleFactor: 1.6, retailFactor: 2.25 }));
    expect(texts).toEqual({ laborMinutes: '', laborRate: '60.000', overhead: '12,5', wholesaleFactor: '1,6', retailFactor: '2,25' });
  });

  it('chưa nhớ gì thì theo mặc định của story', () => {
    expect(textsFromSettings(readSettings(undefined))).toEqual(DEFAULT_TEXTS);
  });

  it('chỉ nhớ số hợp lệ, không nhớ số phút', () => {
    const texts = { ...DEFAULT_TEXTS, laborMinutes: '30', retailFactor: '2,5', overhead: '' };
    expect(rememberField({}, texts, 'retailFactor')).toEqual({ retailFactor: 2.5 });
    expect(rememberField({}, texts, 'overhead')).toBeNull();
    expect(rememberField({}, texts, 'laborMinutes')).toBeNull();
  });
});

describe('Kho vật tư (AC 6, AC 7)', () => {
  const wax: LibraryItem = { id: 'wax', name: 'Sáp đậu nành', packPrice: 120000, packSize: 1, packUnit: 'kg' };

  it('dòng mới thêm vào kho; tìm được không cần dấu', () => {
    const update = upsertLibrary([], { ...CANDLE.lines[0]!, materialId: '' }, 'new-1');
    expect(update.items).toEqual([{ ...wax, id: 'new-1' }]);
    expect(update.line.materialId).toBe('new-1');
    expect(update.changed).toBeNull();
    expect(searchLibrary(update.items, 'sap dau')).toHaveLength(1);
    expect(searchLibrary(update.items, 'tinh dầu')).toHaveLength(0);
  });

  it('trùng tên vật tư trong kho thì dùng lại, đổi giá thì báo đã đổi', () => {
    const update = upsertLibrary([wax], { ...CANDLE.lines[0]!, materialId: '', name: 'sáp đậu nành ', packPrice: 130000 }, 'new-1');
    expect(update.items).toHaveLength(1);
    expect(update.line.materialId).toBe('wax');
    expect(update.changed).toMatchObject({ id: 'wax', packPrice: 130000 });
  });

  it('cùng giá thì không hỏi', () => {
    expect(upsertLibrary([wax], CANDLE.lines[0]!, 'x').changed).toBeNull();
  });

  it('tìm sản phẩm đã lưu đang dùng giá cũ, trừ bản đang mở', () => {
    const record = (id: string, moduleId = 'gia-handmade'): SavedRecord => ({ ...draftOf(id, CANDLE), id, moduleId, createdAt: 0, savedAt: 0 });
    const newer = { ...wax, packPrice: 150000 };
    const using = productsUsing([record('a'), record('b'), record('c', 'lai-san')], newer, 'b');
    expect(using.map((r) => r.id)).toEqual(['a']);
    expect(productsUsing([record('a')], wax)).toEqual([]);
    // Cập nhật: dòng sáp lên 30.000 đ, giá vốn tăng 6.000 + 600 chi phí chung.
    const draft = repricedDraft(record('a'), newer);
    expect(fromRecordInputs(draft.inputs).lines[0]?.packPrice).toBe(150000);
    expect(draft.detail).toBe('Giá vốn 113.300 đ');
  });

  it('gói mới khác loại đơn vị thì đơn vị dùng theo gói', () => {
    expect(applyItem(CANDLE.lines[0]!, { ...wax, packUnit: 'l' }).usedUnit).toBe('l');
    expect(applyItem(CANDLE.lines[0]!, { ...wax, packUnit: 'g' }).usedUnit).toBe('g');
  });

  it('đọc kho đã lưu, bỏ mục hỏng', () => {
    expect(readLibrary([wax, { id: 'x' }, 'oops'])).toEqual([wax]);
    expect(readLibrary(undefined)).toEqual([]);
  });
});
