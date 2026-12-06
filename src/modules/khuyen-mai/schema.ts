// Trường nhập và bản ghi của Khuyến mãi. Khóa trường cũng là khóa trong `SavedRecord.inputs`.
import type { TranslationKey } from '@/core/i18n';

import type { DiscountType } from './calc';

export const MODULE_ID = 'khuyen-mai';

export type CostField = 'price' | 'cost' | 'percentFees' | 'fixedFee' | 'adsPerOrder' | 'packaging';

export type CostFieldSpec = {
  key: CostField;
  label: TranslationKey;
  kind: 'money' | 'percent';
  /** Giá gốc và giá vốn là bắt buộc; hai ô này đậm hơn. */
  required: boolean;
};

export const COST_FIELDS: readonly CostFieldSpec[] = [
  { key: 'price', label: 'modules.khuyen-mai.fields.price', kind: 'money', required: true },
  { key: 'cost', label: 'modules.khuyen-mai.fields.cost', kind: 'money', required: true },
  { key: 'percentFees', label: 'modules.khuyen-mai.fields.percentFees', kind: 'percent', required: false },
  { key: 'fixedFee', label: 'modules.khuyen-mai.fields.fixedFee', kind: 'money', required: false },
  { key: 'adsPerOrder', label: 'modules.khuyen-mai.fields.adsPerOrder', kind: 'money', required: false },
  { key: 'packaging', label: 'modules.khuyen-mai.fields.packaging', kind: 'money', required: false },
];

/** Chuỗi đang hiện trong từng ô chi phí: tiền `150.000`, phần trăm `10` hoặc `4,5`. */
export type CostTexts = Record<CostField, string>;

export const EMPTY_COSTS: CostTexts = { price: '', cost: '', percentFees: '', fixedFee: '', adsPerOrder: '', packaging: '' };

/** Mỗi kiểu khuyến mãi giữ ô mức giảm riêng, để đổi kiểu không mất số đã nhập (AC 5). */
export type DiscountTexts = { percent: string; amount: string; x: string; y: string };

export const DEFAULT_DISCOUNT: DiscountTexts = { percent: '', amount: '', x: '2', y: '1' };

export const DISCOUNT_TYPES: readonly { type: DiscountType; label: TranslationKey }[] = [
  { type: 'percent', label: 'modules.khuyen-mai.types.percent' },
  { type: 'amount', label: 'modules.khuyen-mai.types.amount' },
  { type: 'buyXgetY', label: 'modules.khuyen-mai.types.buyXgetY' },
];

/** Số sản phẩm tối đa của ô X và ô Y. */
export const MAX_ITEMS_DIGITS = 2;
