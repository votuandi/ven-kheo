// Kho nguyên liệu và món làm thành phần của Giá vốn món (US-13, AC 4, AC 6). Hàm thuần trên danh sách bản ghi;
// màn hình lưu qua cài đặt và sổ bản ghi của app.
import { applyItem, samePack, type LibraryItem, type MaterialLine } from '@/core/materials';
import type { RecordDraft, SavedRecord } from '@/core/records';

import { computeGiaVonMon, draftOf, fromRecordInputs, yieldOf } from './record';
import { MODULE_ID, SUB_DISH_PREFIX, type GiaVonMonState } from './schema';

export const subDishId = (recordId: string) => `${SUB_DISH_PREFIX}${recordId}`;

export const isSubDishId = (materialId: string) => materialId.startsWith(SUB_DISH_PREFIX);

const dishes = (records: readonly SavedRecord[]) => records.filter((record) => record.moduleId === MODULE_ID);

const hasSubDish = (state: GiaVonMonState) => state.lines.some((line) => isSubDishId(line.materialId));

/** Món đã lưu dưới dạng một mục kho: giá vốn cả mẻ, lượng và đơn vị của mẻ. */
export function subDishItem(id: string, name: string, state: GiaVonMonState): LibraryItem {
  return { id: subDishId(id), name, packPrice: computeGiaVonMon(state).unitCost, packSize: yieldOf(state), packUnit: state.yieldUnit };
}

/** Món đã lưu đang dùng món `recordId` làm thành phần. */
export function dishesUsing(records: readonly SavedRecord[], recordId: string): SavedRecord[] {
  const id = subDishId(recordId);
  return dishes(records).filter((record) => fromRecordInputs(record.inputs).lines.some((line) => line.materialId === id));
}

/**
 * Món chọn được làm thành phần của món đang mở, tối đa 2 cấp (AC 6): chỉ món không dùng món khác, khác món đang
 * mở; món đang mở đã là thành phần của món khác, hoặc đang có dòng nguyên liệu bị kéo vào món khác, thì không
 * nhận thêm món nào.
 */
export function subDishCandidates(records: readonly SavedRecord[], currentId: string | undefined): LibraryItem[] {
  if (currentId !== undefined && dishesUsing(records, currentId).length > 0) return [];
  return dishes(records)
    .filter((record) => record.id !== currentId)
    .map((record) => ({ record, state: fromRecordInputs(record.inputs) }))
    .filter(({ state }) => !hasSubDish(state))
    .map(({ record, state }) => subDishItem(record.id, record.name, state));
}

export type Repriced = { id: string; name: string; draft: RecordDraft };

/** Dòng của món theo các mục kho vừa đổi; giữ nguyên khi không dòng nào đổi. */
function applyChanges(lines: readonly MaterialLine[], changes: ReadonlyMap<string, LibraryItem>): MaterialLine[] | null {
  let touched = false;
  const next = lines.map((line) => {
    const item = changes.get(line.materialId);
    if (!item || samePack(line, item)) return line;
    touched = true;
    return applyItem(line, item);
  });
  return touched ? next : null;
}

/**
 * Tính lại mọi món đã lưu dùng các mục kho vừa đổi (AC 4), rồi các món dùng những món đó làm thành phần (AC 6).
 * Trả bản ghi mới của từng món bị ảnh hưởng theo thứ tự trong sổ; số đã nhập khác giữ nguyên.
 */
export function repriceDishes(records: readonly SavedRecord[], changed: readonly LibraryItem[]): Repriced[] {
  const states = new Map(dishes(records).map((record) => [record.id, { record, state: fromRecordInputs(record.inputs) }]));
  const updated = new Map<string, GiaVonMonState>();
  let changes = new Map(changed.map((item) => [item.id, item]));
  // Món lồng tối đa 2 cấp nên chỉ cần vài vòng; giới hạn số vòng để dữ liệu hỏng (món tự dùng mình) không lặp mãi.
  for (let round = 0; round < 3 && changes.size > 0; round++) {
    const next = new Map<string, LibraryItem>();
    for (const [id, { record, state }] of states) {
      const current = updated.get(id) ?? state;
      const lines = applyChanges(current.lines, changes);
      if (!lines) continue;
      const repriced = { ...current, lines };
      updated.set(id, repriced);
      next.set(subDishId(id), subDishItem(id, record.name, repriced));
    }
    changes = next;
  }
  return [...updated].map(([id, state]) => {
    const name = states.get(id)?.record.name ?? '';
    return { id, name, draft: draftOf(name, state) };
  });
}
