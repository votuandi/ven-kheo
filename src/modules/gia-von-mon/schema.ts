// Trường nhập và bản ghi của Giá vốn món (US-13).
import type { TranslationKey } from '@/core/i18n';
import type { MaterialLine, Unit } from '@/core/materials';

export const MODULE_ID = 'gia-von-mon';

/** Khóa cài đặt: kho nguyên liệu dùng chung cho các món. */
export const LIBRARY_KEY = 'gia-von-mon.ingredients';

/** Mã kho của một món đã lưu dùng làm thành phần (AC 6): `mon:<mã bản ghi>`. */
export const SUB_DISH_PREFIX = 'mon:';

export type Field = 'waste' | 'packaging' | 'price' | 'commission' | 'target' | 'yieldSize';

export type FieldSpec = { key: Field; label: TranslationKey; kind: 'money' | 'percent' | 'quantity' };

export const FIELDS: Readonly<Record<Field, FieldSpec>> = {
  waste: { key: 'waste', label: 'modules.gia-von-mon.fields.waste', kind: 'percent' },
  packaging: { key: 'packaging', label: 'modules.gia-von-mon.fields.packaging', kind: 'money' },
  price: { key: 'price', label: 'modules.gia-von-mon.fields.price', kind: 'money' },
  commission: { key: 'commission', label: 'modules.gia-von-mon.fields.commission', kind: 'percent' },
  target: { key: 'target', label: 'modules.gia-von-mon.fields.target', kind: 'percent' },
  yieldSize: { key: 'yieldSize', label: 'modules.gia-von-mon.fields.yieldSize', kind: 'quantity' },
};

/** Chuỗi đang hiện trong từng ô: phần trăm `5`, tiền `1.800`, lượng `1`. */
export type Texts = Record<Field, string>;

/**
 * Mặc định của món mới: tỷ lệ giá vốn mục tiêu 30% (mockup) và mẻ ra 1 phần. Đây là điểm xuất phát người dùng sửa
 * được, không phải hệ số pháp lý.
 */
export const DEFAULT_TEXTS: Texts = { waste: '', packaging: '', price: '', commission: '', target: '30', yieldSize: '1' };

export type GiaVonMonState = {
  lines: readonly MaterialLine[];
  texts: Texts;
  /** Có bán qua app giao đồ ăn hay không. */
  channel: boolean;
  /** Đơn vị của mẻ khi món làm thành phần món khác; mặc định `cai` (phần). */
  yieldUnit: Unit;
};

export const EMPTY_STATE: GiaVonMonState = { lines: [], texts: DEFAULT_TEXTS, channel: false, yieldUnit: 'cai' };
