// Trường nhập và bản ghi của Nhập hàng (US-14).
import type { TranslationKey } from '@/core/i18n';

import type { Allocation } from './calc';

export const MODULE_ID = 'nhap-hang';

/** Khóa cài đặt: tỷ giá và đơn giá vận chuyển gần nhất, điền sẵn cho lô sau (AC 5). */
export const LAST_KEY = 'nhap-hang.last';

/** Ô của cả lô. */
export type Field = 'exchangeRate' | 'buyingFee' | 'domesticShipping' | 'weight' | 'shippingPerKg' | 'length' | 'width' | 'height' | 'divisor' | 'other';

/** Ô của một mặt hàng. */
export type ItemField = 'quantity' | 'unitPrice' | 'itemWeight';

/** `money`: số nguyên đồng; `count`: số nguyên không phải tiền; `percent`; `quantity`: số thập phân (tệ, kg, cm). */
export type FieldKind = 'money' | 'count' | 'percent' | 'quantity';

export type FieldSpec<K extends string> = { key: K; label: TranslationKey; kind: FieldKind };

export const FIELDS: Readonly<Record<Field, FieldSpec<Field>>> = {
  exchangeRate: { key: 'exchangeRate', label: 'modules.nhap-hang.fields.exchangeRate', kind: 'money' },
  buyingFee: { key: 'buyingFee', label: 'modules.nhap-hang.fields.buyingFee', kind: 'percent' },
  domesticShipping: { key: 'domesticShipping', label: 'modules.nhap-hang.fields.domesticShipping', kind: 'quantity' },
  weight: { key: 'weight', label: 'modules.nhap-hang.fields.weight', kind: 'quantity' },
  shippingPerKg: { key: 'shippingPerKg', label: 'modules.nhap-hang.fields.shippingPerKg', kind: 'money' },
  length: { key: 'length', label: 'modules.nhap-hang.fields.length', kind: 'quantity' },
  width: { key: 'width', label: 'modules.nhap-hang.fields.width', kind: 'quantity' },
  height: { key: 'height', label: 'modules.nhap-hang.fields.height', kind: 'quantity' },
  divisor: { key: 'divisor', label: 'modules.nhap-hang.fields.divisor', kind: 'count' },
  other: { key: 'other', label: 'modules.nhap-hang.fields.other', kind: 'money' },
};

export const ITEM_FIELDS: Readonly<Record<ItemField, FieldSpec<ItemField>>> = {
  quantity: { key: 'quantity', label: 'modules.nhap-hang.fields.quantity', kind: 'count' },
  unitPrice: { key: 'unitPrice', label: 'modules.nhap-hang.fields.unitPrice', kind: 'quantity' },
  itemWeight: { key: 'itemWeight', label: 'modules.nhap-hang.fields.itemWeight', kind: 'quantity' },
};

export type Texts = Record<Field, string>;

export type ItemState = { name: string; texts: Record<ItemField, string> };

/**
 * Hệ số quy đổi cân theo thể tích mặc định 6.000 (cm³ mỗi kg, mức nhiều nhà vận chuyển dùng). Đây là điểm xuất
 * phát người dùng sửa được theo bên vận chuyển của mình, không phải mức phí.
 */
export const DEFAULT_TEXTS: Texts = {
  exchangeRate: '',
  buyingFee: '',
  domesticShipping: '',
  weight: '',
  shippingPerKg: '',
  length: '',
  width: '',
  height: '',
  divisor: '6.000',
  other: '',
};

export const EMPTY_ITEM: ItemState = { name: '', texts: { quantity: '', unitPrice: '', itemWeight: '' } };

export type NhapHangState = {
  /** Luôn có ít nhất một mặt hàng. */
  items: readonly ItemState[];
  texts: Texts;
  allocation: Allocation;
};

export const EMPTY_STATE: NhapHangState = { items: [EMPTY_ITEM], texts: DEFAULT_TEXTS, allocation: 'value' };
