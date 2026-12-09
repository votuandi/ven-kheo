// Trường nhập và bản ghi của Quảng cáo. Khóa trường cũng là khóa trong `SavedRecord.inputs`.
import type { TranslationKey } from '@/core/i18n';

export const MODULE_ID = 'quang-cao';

export type Field = 'price' | 'profitBeforeAds' | 'targetProfit' | 'runningRoas' | 'dailyBudget';

export type FieldSpec = {
  key: Field;
  label: TranslationKey;
  /** `decimal`: số thập phân không phải tiền (ROAS `4,0`). */
  kind: 'money' | 'decimal';
};

export const FIELDS: Readonly<Record<Field, FieldSpec>> = {
  price: { key: 'price', label: 'modules.quang-cao.fields.price', kind: 'money' },
  profitBeforeAds: { key: 'profitBeforeAds', label: 'modules.quang-cao.fields.profitBeforeAds', kind: 'money' },
  targetProfit: { key: 'targetProfit', label: 'modules.quang-cao.fields.targetProfit', kind: 'money' },
  runningRoas: { key: 'runningRoas', label: 'modules.quang-cao.fields.runningRoas', kind: 'decimal' },
  dailyBudget: { key: 'dailyBudget', label: 'modules.quang-cao.fields.dailyBudget', kind: 'money' },
};

/** Chuỗi đang hiện trong từng ô: tiền `150.000` (lãi trước quảng cáo nhận từ Lãi sàn có thể âm), ROAS `4,0`. */
export type QuangCaoTexts = Record<Field, string>;

export const EMPTY_TEXTS: QuangCaoTexts = { price: '', profitBeforeAds: '', targetProfit: '', runningRoas: '', dailyBudget: '' };
