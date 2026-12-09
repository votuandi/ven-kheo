// Kho vật tư dùng chung giữa các sản phẩm (US-07, AC 6, AC 7). Hàm thuần trên danh sách; màn hình lưu qua
// cài đặt của app.
import type { PreferenceValue } from '@/core/preferences';
import { foldSearchText, type SavedRecord } from '@/core/records';

import { compatibleUnits, isUnit } from './calc';
import { draftOf, fromRecordInputs } from './record';
import { MODULE_ID, type LibraryItem, type MaterialLine } from './schema';

export function readLibrary(value: PreferenceValue | undefined): LibraryItem[] {
  if (!Array.isArray(value)) return [];
  const items: LibraryItem[] = [];
  for (const entry of value as readonly PreferenceValue[]) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue;
    const { id, name, packPrice, packSize, packUnit } = entry as Record<string, PreferenceValue>;
    if (typeof id !== 'string' || typeof name !== 'string' || typeof packPrice !== 'number' || typeof packSize !== 'number' || !isUnit(packUnit)) continue;
    items.push({ id, name, packPrice, packSize, packUnit });
  }
  return items;
}

/** Vật tư trong kho có tên khớp chuỗi đang gõ (bỏ dấu, không phân biệt hoa thường). */
export function searchLibrary(items: readonly LibraryItem[], query: string): LibraryItem[] {
  const folded = foldSearchText(query.trim());
  return folded === '' ? [...items] : items.filter((item) => foldSearchText(item.name).includes(folded));
}

const sameName = (a: string, b: string) => foldSearchText(a.trim()) === foldSearchText(b.trim());

const samePack = (a: Pick<LibraryItem, 'packPrice' | 'packSize' | 'packUnit'>, b: Pick<LibraryItem, 'packPrice' | 'packSize' | 'packUnit'>) =>
  a.packPrice === b.packPrice && a.packSize === b.packSize && a.packUnit === b.packUnit;

export type LibraryUpdate = {
  items: LibraryItem[];
  /** Dòng đã gắn với vật tư trong kho. */
  line: MaterialLine;
  /** Vật tư đã có trong kho và giá hoặc gói vừa đổi (AC 7). */
  changed: LibraryItem | null;
};

/**
 * Ghi dòng vừa nhập vào kho: dòng đã gắn một vật tư, hoặc trùng tên một vật tư, thì cập nhật vật tư đó; còn lại
 * thêm vật tư mới với mã `newId`.
 */
export function upsertLibrary(items: readonly LibraryItem[], line: MaterialLine, newId: string): LibraryUpdate {
  const existing = items.find((item) => item.id === line.materialId) ?? items.find((item) => sameName(item.name, line.name));
  const item: LibraryItem = { id: existing?.id ?? newId, name: line.name, packPrice: line.packPrice, packSize: line.packSize, packUnit: line.packUnit };
  const next = existing ? items.map((other) => (other.id === existing.id ? item : other)) : [...items, item];
  return { items: next, line: { ...line, materialId: item.id }, changed: existing && !samePack(existing, item) ? item : null };
}

/** Dòng của sản phẩm theo giá mới trong kho; giữ lượng dùng, đổi đơn vị dùng khi khác loại với gói mới. */
export function applyItem(line: MaterialLine, item: LibraryItem): MaterialLine {
  const usedUnit = compatibleUnits(item.packUnit).includes(line.usedUnit) ? line.usedUnit : item.packUnit;
  return { ...line, name: item.name, packPrice: item.packPrice, packSize: item.packSize, packUnit: item.packUnit, usedUnit };
}

/** Sản phẩm đã lưu đang dùng vật tư `item` với giá cũ, trừ bản ghi đang mở. */
export function productsUsing(records: readonly SavedRecord[], item: LibraryItem, exceptId?: string): SavedRecord[] {
  return records.filter(
    (record) =>
      record.moduleId === MODULE_ID &&
      record.id !== exceptId &&
      fromRecordInputs(record.inputs).lines.some((line) => line.materialId === item.id && !samePack(line, item)),
  );
}

/** Bản ghi sau khi cập nhật giá vật tư `item`: số đã nhập khác giữ nguyên, kết quả tính lại. */
export function repricedDraft(record: SavedRecord, item: LibraryItem) {
  const state = fromRecordInputs(record.inputs);
  const lines = state.lines.map((line) => (line.materialId === item.id ? applyItem(line, item) : line));
  return draftOf(record.name, { ...state, lines });
}
