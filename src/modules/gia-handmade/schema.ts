// Trường nhập, bản ghi và cài đặt nhớ cho lần sau của Giá handmade (US-07).
import type { TranslationKey } from '@/core/i18n';

import type { Unit } from './calc';

export const MODULE_ID = 'gia-handmade';

/** Khóa cài đặt: giá công, chi phí chung và hệ số nhớ cho sản phẩm sau (AC 8). */
export const SETTINGS_KEY = 'gia-handmade.settings';
/** Khóa cài đặt: kho vật tư dùng chung cho các sản phẩm. */
export const LIBRARY_KEY = 'gia-handmade.materials';

/** Một vật tư trong kho: giá và lượng của cả gói. */
export type LibraryItem = { id: string; name: string; packPrice: number; packSize: number; packUnit: Unit };

/** Một dòng vật tư của sản phẩm. `materialId` trỏ tới vật tư trong kho. */
export type MaterialLine = {
  materialId: string;
  name: string;
  packPrice: number;
  packSize: number;
  packUnit: Unit;
  used: number;
  usedUnit: Unit;
};

export type Field = 'laborMinutes' | 'laborRate' | 'overhead' | 'wholesaleFactor' | 'retailFactor';

export type FieldSpec = { key: Field; label: TranslationKey; kind: 'money' | 'percent' | 'decimal' | 'quantity' };

export const FIELDS: Readonly<Record<Field, FieldSpec>> = {
  laborMinutes: { key: 'laborMinutes', label: 'modules.gia-handmade.fields.laborMinutes', kind: 'quantity' },
  laborRate: { key: 'laborRate', label: 'modules.gia-handmade.fields.laborRate', kind: 'money' },
  overhead: { key: 'overhead', label: 'modules.gia-handmade.fields.overhead', kind: 'percent' },
  wholesaleFactor: { key: 'wholesaleFactor', label: 'modules.gia-handmade.fields.wholesaleFactor', kind: 'decimal' },
  retailFactor: { key: 'retailFactor', label: 'modules.gia-handmade.fields.retailFactor', kind: 'decimal' },
};

/** Chuỗi đang hiện trong từng ô: phút `20`, tiền `60.000`, phần trăm `10`, hệ số `1,5`. */
export type Texts = Record<Field, string>;

/** Ô nhớ cho sản phẩm sau (AC 8 và giá công mỗi giờ). Số phút là của từng sản phẩm. */
export const REMEMBERED: readonly Field[] = ['laborRate', 'overhead', 'wholesaleFactor', 'retailFactor'];

/**
 * Mặc định của story khi chưa nhớ gì: chi phí chung 10%, hệ số sỉ 1,5, hệ số lẻ 2. Đây là điểm xuất phát người
 * dùng sửa được cho từng sản phẩm, không phải mức phí hay hệ số pháp lý.
 */
export const DEFAULT_TEXTS: Texts = { laborMinutes: '', laborRate: '', overhead: '10', wholesaleFactor: '1,5', retailFactor: '2' };

export type GiaHandmadeState = { lines: readonly MaterialLine[]; texts: Texts };
