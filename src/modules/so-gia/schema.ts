// Trạng thái màn So giá đơn vị (US-28). Module không lưu bản ghi: số đã nhập chỉ sống trong màn.
import { parseDecimalInput, parseMoney, QUANTITY_INPUT } from '@/core/money';

import { calcSoGia, type Dimension, type SoGiaResult, type Unit } from './calc';

export const MODULE_ID = 'so-gia';

/** Từ 2 đến 4 gói (mô tả tính năng). */
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 4;

export const dimensions: readonly Dimension[] = ['volume', 'mass', 'count'];

/** Đơn vị chọn được trong mỗi loại. Chọn loại ở đầu màn nên không bao giờ so hai đơn vị khác loại (AC 2). */
export const UNITS_OF: Readonly<Record<Dimension, readonly Unit[]>> = {
  volume: ['ml', 'l'],
  mass: ['g', 'kg'],
  count: ['cai'],
};

/** Một gói đang nhập: chuỗi trong ô giá (`32.000`), ô lượng (`1,5`) và đơn vị. */
export type OptionDraft = { price: string; amount: string; unit: Unit };

export type SoGiaState = { dimension: Dimension; options: OptionDraft[] };

export function emptyOption(dimension: Dimension): OptionDraft {
  return { price: '', amount: '', unit: UNITS_OF[dimension][0] ?? 'cai' };
}

export const INITIAL_STATE: SoGiaState = { dimension: 'volume', options: [emptyOption('volume'), emptyOption('volume')] };

/** Đổi loại đơn vị: giữ số đã nhập, mỗi gói sang đơn vị nhỏ của loại mới. */
export function withDimension(state: SoGiaState, dimension: Dimension): SoGiaState {
  const unit = UNITS_OF[dimension][0] ?? 'cai';
  return { dimension, options: state.options.map((option) => ({ ...option, unit })) };
}

/** Đọc các ô rồi tính. Ô trống hoặc sai dạng thành 0: gói đó chưa được so. */
export function computeSoGia(state: SoGiaState): SoGiaResult {
  return calcSoGia({
    options: state.options.map((option) => ({
      price: parseMoney(option.price) ?? 0,
      amount: parseDecimalInput(option.amount, QUANTITY_INPUT) ?? 0,
      unit: option.unit,
    })),
  });
}

/** Tên gói theo vị trí: Gói A, Gói B, ... */
export function optionLetter(index: number): string {
  return String.fromCharCode('A'.charCodeAt(0) + index);
}
