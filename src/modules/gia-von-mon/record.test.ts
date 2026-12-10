import type { MaterialLine } from '@/core/materials';
import { createMemoryRecordStore } from '@/core/records';

import { dishesUsing, repriceDishes, subDishCandidates, subDishId, subDishItem } from './library';
import { computeGiaVonMon, draftOf, fromRecordInputs, summarizeRecord, toRecordInputs } from './record';
import { DEFAULT_TEXTS, EMPTY_STATE, type GiaVonMonState } from './schema';

const line = (materialId: string, name: string, packPrice: number, packSize: number, packUnit: MaterialLine['packUnit'], used: number, usedUnit = packUnit): MaterialLine => ({
  materialId,
  name,
  packPrice,
  packSize,
  packUnit,
  used,
  usedUnit,
});

const TEA = line('tea', 'Trà đen', 150000, 500, 'g', 8);

// Hành trình của story: trà, bột kem, đường, trân châu từ kho; hao hụt 5%, bao bì 1.800 đ, giá bán 30.000 đ.
const MILK_TEA: GiaVonMonState = {
  ...EMPTY_STATE,
  lines: [TEA, line('cream', 'Bột kem', 90000, 1, 'kg', 30, 'g'), line('sugar', 'Đường', 25000, 1, 'kg', 20, 'g'), line('pearl', 'Trân châu', 60000, 1, 'kg', 40, 'g')],
  texts: { ...DEFAULT_TEXTS, waste: '5', packaging: '1.800', price: '30.000' },
};

describe('Giá vốn món: trạng thái màn hình', () => {
  it('hành trình của story ra đúng số của AC 1 đến AC 3; định lượng g quy đổi từ gói kg (AC 5)', () => {
    expect(computeGiaVonMon(MILK_TEA)).toMatchObject({ ingredientTotal: 8000, unitCost: 10200, costRatioPercent: 34, grossProfit: 19800, suggestedPrice: 34000 });
  });

  it('chỉ trừ chiết khấu khi bật kênh giao đồ ăn (AC 2)', () => {
    const off = { ...MILK_TEA, texts: { ...MILK_TEA.texts, commission: '25' } };
    expect(computeGiaVonMon(off).grossProfitViaChannel).toBe(19800);
    expect(computeGiaVonMon({ ...off, channel: true }).grossProfitViaChannel).toBe(12300);
  });

  it('lưu rồi mở lại giữ nguyên số đã nhập', () => {
    const state: GiaVonMonState = { ...MILK_TEA, channel: true, texts: { ...MILK_TEA.texts, commission: '25' }, yieldUnit: 'cai' };
    const inputs = toRecordInputs(state);
    expect(inputs).toMatchObject({ waste: 0.05, packaging: 1800, price: 30000, commission: 0.25, target: 0.3, yieldSize: 1, channel: true });
    expect(fromRecordInputs(inputs)).toEqual(state);
  });

  it('bản ghi hỏng thì mở với mặc định, bỏ dòng hỏng', () => {
    const state = fromRecordInputs({ ingredients: JSON.stringify([{ name: 'x' }, TEA]), waste: 'abc', yieldUnit: 'tấn' });
    expect(state).toEqual({ ...EMPTY_STATE, lines: [TEA] });
  });

  it('bản ghi: giá vốn là con số chính', () => {
    const draft = draftOf('Trà sữa trân châu M', MILK_TEA);
    expect(draft.headline).toEqual({ value: 10200, kind: 'amount' });
    expect(draft.detail).toBe('Giá vốn 10.200 đ');
    expect(summarizeRecord(draft.inputs)).toEqual(draft.headline);
  });
});

// Trân châu nấu sẵn: 1 kg trân châu khô 60.000 đ, đường 200 g, ra mẻ 2 kg.
const COOKED_PEARL: GiaVonMonState = {
  ...EMPTY_STATE,
  lines: [line('pearl', 'Trân châu', 60000, 1, 'kg', 1, 'kg'), line('sugar', 'Đường', 25000, 1, 'kg', 200, 'g')],
  texts: { ...DEFAULT_TEXTS, yieldSize: '2' },
  yieldUnit: 'kg',
};

function seed() {
  const store = createMemoryRecordStore([], () => 1);
  const pearl = store.create(draftOf('Trân châu đã nấu', COOKED_PEARL));
  const pearlItem = subDishItem(pearl.id, pearl.name, COOKED_PEARL);
  const withPearl: GiaVonMonState = { ...MILK_TEA, lines: [TEA, line(pearlItem.id, pearlItem.name, pearlItem.packPrice, pearlItem.packSize, pearlItem.packUnit, 40, 'g')] };
  const milkTea = store.create(draftOf('Trà sữa trân châu M', withPearl));
  const lemonTea = store.create(draftOf('Trà chanh', { ...EMPTY_STATE, lines: [line('tea', 'Trà đen', 150000, 500, 'g', 5)] }));
  return { store, pearl, milkTea, lemonTea };
}

describe('Giá vốn món: món làm thành phần (AC 6)', () => {
  it('món làm thành phần tính theo giá vốn cả mẻ và quy đổi đơn vị của mẻ', () => {
    const { pearl, milkTea, store } = seed();
    // Mẻ 2 kg giá vốn 65.000 đ; dùng 40 g = 1.300 đ.
    expect(subDishItem(pearl.id, pearl.name, COOKED_PEARL)).toEqual({ id: subDishId(pearl.id), name: 'Trân châu đã nấu', packPrice: 65000, packSize: 2, packUnit: 'kg' });
    expect(computeGiaVonMon(fromRecordInputs(store.get(milkTea.id)?.inputs ?? {})).ingredientTotal).toBe(2400 + 1300);
  });

  it('chỉ món không dùng món khác mới làm thành phần được: tối đa 2 cấp', () => {
    const { store, pearl, milkTea, lemonTea } = seed();
    const records = store.list();
    expect(dishesUsing(records, pearl.id).map((r) => r.id)).toEqual([milkTea.id]);
    // Món mới: chọn được trân châu và trà chanh, không chọn được trà sữa (đã dùng trân châu).
    expect(subDishCandidates(records, undefined).map((item) => item.id).sort()).toEqual([subDishId(pearl.id), subDishId(lemonTea.id)].sort());
    // Trân châu đã là thành phần của trà sữa nên không nhận thêm món nào.
    expect(subDishCandidates(records, pearl.id)).toEqual([]);
    // Trà chanh không tự chọn chính nó.
    expect(subDishCandidates(records, lemonTea.id).map((item) => item.id)).toEqual([subDishId(pearl.id)]);
  });

  it('bản ghi của module khác không phải món', () => {
    const store = createMemoryRecordStore([], () => 1);
    store.create({ moduleId: 'gia-handmade', name: 'Nến', detail: '', inputs: {}, headline: { value: 0, kind: 'amount' } });
    expect(subDishCandidates(store.list(), undefined)).toEqual([]);
  });
});

describe('Giá vốn món: đổi giá trong kho tính lại mọi món (AC 4)', () => {
  it('đổi giá gói trà: mọi món dùng trà tính lại, món khác giữ nguyên', () => {
    const { store, milkTea, lemonTea } = seed();
    const tea = { id: 'tea', name: 'Trà đen', packPrice: 200000, packSize: 500, packUnit: 'g' as const };
    const repriced = repriceDishes(store.list(), [tea]);
    expect(repriced.map((r) => r.name).sort()).toEqual(['Trà chanh', 'Trà sữa trân châu M']);
    const byId = new Map(repriced.map((r) => [r.id, r.draft]));
    // Trà 8 g: 2.400 → 3.200 đ.
    expect(computeGiaVonMon(fromRecordInputs(byId.get(milkTea.id)?.inputs ?? {})).ingredientTotal).toBe(3200 + 1300);
    expect(byId.get(lemonTea.id)?.headline.value).toBe(2000);
  });

  it('đổi giá nguyên liệu của món thành phần thì món dùng nó cũng tính lại', () => {
    const { store, pearl, milkTea } = seed();
    const dryPearl = { id: 'pearl', name: 'Trân châu', packPrice: 80000, packSize: 1, packUnit: 'kg' as const };
    const repriced = repriceDishes(store.list(), [dryPearl]);
    expect(repriced.map((r) => r.id)).toEqual([pearl.id, milkTea.id]);
    // Mẻ 85.000 đ / 2 kg, dùng 40 g = 1.700 đ.
    expect(computeGiaVonMon(fromRecordInputs(repriced[1]?.draft.inputs ?? {})).ingredientTotal).toBe(2400 + 1700);
  });

  it('giá không đổi thì không món nào bị ảnh hưởng', () => {
    const { store } = seed();
    expect(repriceDishes(store.list(), [{ id: 'tea', name: 'Trà đen', packPrice: 150000, packSize: 500, packUnit: 'g' }])).toEqual([]);
  });

  it('dữ liệu hỏng (món tự dùng mình) không lặp mãi', () => {
    const store = createMemoryRecordStore([], () => 1);
    const loop = store.create(draftOf('Lặp', { ...EMPTY_STATE, lines: [TEA] }));
    store.update(loop.id, draftOf('Lặp', { ...EMPTY_STATE, lines: [TEA, line(subDishId(loop.id), 'Lặp', 1, 1, 'cai', 1)] }));
    expect(() => repriceDishes(store.list(), [{ ...TEA, id: 'tea', packPrice: 1 }])).not.toThrow();
  });
});
