// Kho vật tư dùng chung giữa các sản phẩm (US-07, AC 6, AC 7). Hàm thuần trên danh sách; màn hình lưu qua
// cài đặt của app.
import { applyItem, samePack } from '@/core/materials';
import type { SavedRecord } from '@/core/records';

import { draftOf, fromRecordInputs } from './record';
import { MODULE_ID, type LibraryItem } from './schema';

export { applyItem, readLibrary, searchLibrary, upsertLibrary, type LibraryUpdate } from '@/core/materials';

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
