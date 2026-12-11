// Trường nhập và bản ghi của Giá công freelancer (US-18). Khóa trường cũng là khóa trong `SavedRecord.inputs`.
import type { TranslationKey } from '@/core/i18n';

export const MODULE_ID = 'gia-cong';

export type Field = 'targetIncome' | 'fixedCosts' | 'workDays' | 'billableHoursPerDay' | 'projectHours' | 'contingency';

export type FieldSpec = {
  key: Field;
  label: TranslationKey;
  /** `quantity`: số ngày, số giờ, có thể có phần lẻ (`4,5`). `percent`: phần trăm (`20`). */
  kind: 'money' | 'quantity' | 'percent';
  /** Dòng phụ dưới nhãn. */
  caption?: TranslationKey;
  /** Đơn vị hiện sau số. */
  unit?: TranslationKey;
};

export const FIELDS: Readonly<Record<Field, FieldSpec>> = {
  targetIncome: { key: 'targetIncome', label: 'modules.gia-cong.fields.targetIncome', kind: 'money' },
  fixedCosts: { key: 'fixedCosts', label: 'modules.gia-cong.fields.fixedCosts', kind: 'money', caption: 'modules.gia-cong.fields.fixedCostsHint' },
  workDays: { key: 'workDays', label: 'modules.gia-cong.fields.workDays', kind: 'quantity', unit: 'modules.gia-cong.units.days' },
  billableHoursPerDay: {
    key: 'billableHoursPerDay',
    label: 'modules.gia-cong.fields.billableHoursPerDay',
    kind: 'quantity',
    caption: 'modules.gia-cong.fields.billableHoursHint',
    unit: 'modules.gia-cong.units.hours',
  },
  projectHours: { key: 'projectHours', label: 'modules.gia-cong.fields.projectHours', kind: 'quantity', unit: 'modules.gia-cong.units.hours' },
  contingency: { key: 'contingency', label: 'modules.gia-cong.fields.contingency', kind: 'percent', unit: 'modules.gia-cong.units.percent' },
};

export const MONTH_FIELDS: readonly Field[] = ['targetIncome', 'fixedCosts', 'workDays', 'billableHoursPerDay'];
export const PROJECT_FIELDS: readonly Field[] = ['projectHours', 'contingency'];

/** Chuỗi đang hiện trong từng ô: tiền `20.000.000`, ngày `20`, giờ `4,5`, phần trăm `20`. */
export type Texts = Record<Field, string>;

/** Ô trống khi mở từ Trang chủ. Dự phòng để trống là 0%. */
export const EMPTY_TEXTS: Texts = { targetIncome: '', fixedCosts: '', workDays: '', billableHoursPerDay: '', projectHours: '', contingency: '' };

/** Trạng thái màn: số đã nhập và tên dự án (tên hạng mục khi chuyển sang Báo giá). */
export type GiaCongState = { texts: Texts; projectName: string };
