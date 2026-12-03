// Trường nhập và bản ghi của Lãi sàn. Khóa trường cũng là khóa trong `SavedRecord.inputs`.
import type { TranslationKey } from '@/core/i18n';
import type { RecordValue } from '@/core/records';

export const MODULE_ID = 'lai-san';

export type MoneyField = 'price' | 'cost' | 'voucher' | 'adsPerOrder' | 'packaging';

export type FieldSpec = {
  key: MoneyField;
  label: TranslationKey;
  /** Chỉ giá bán và giá vốn là bắt buộc; hai ô này đậm hơn. */
  required: boolean;
};

export const FIELDS: readonly FieldSpec[] = [
  { key: 'price', label: 'modules.lai-san.fields.price', required: true },
  { key: 'cost', label: 'modules.lai-san.fields.cost', required: true },
  { key: 'voucher', label: 'modules.lai-san.fields.voucher', required: false },
  { key: 'adsPerOrder', label: 'modules.lai-san.fields.adsPerOrder', required: false },
  { key: 'packaging', label: 'modules.lai-san.fields.packaging', required: false },
];

/** Chuỗi đang hiện trong từng ô nhập (đã định dạng `150.000`). */
export type MoneyTexts = Record<MoneyField, string>;

export const EMPTY_TEXTS: MoneyTexts = { price: '', cost: '', voucher: '', adsPerOrder: '', packaging: '' };

/** Bản ghi đã lưu có thể mang mã sàn ở khóa `platform`. */
export const PLATFORM_KEY = 'platform';

export function isMoneyField(key: string): key is MoneyField {
  return FIELDS.some((field) => field.key === key);
}

export type RecordInputs = Readonly<Record<string, RecordValue>>;
