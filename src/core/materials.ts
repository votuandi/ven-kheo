// Kho vật tư, nguyên liệu dùng chung giữa các module tính giá vốn (US-07 Giá handmade, US-13 Giá vốn món):
// đơn vị và quy đổi, chi phí một dòng, và các hàm thuần trên danh sách kho. Mỗi module giữ kho riêng của mình
// trong cài đặt của app; tệp này chỉ chứa phần dùng chung.
import { t, type TranslationKey } from '@/core/i18n';
import { formatQuantity, roundMoney } from '@/core/money';
import type { PreferenceValue } from '@/core/preferences';
import { foldSearchText } from '@/core/records';

/** Đơn vị lượng hỗ trợ. `cai` là "cái". */
export const UNITS = ['g', 'kg', 'ml', 'l', 'cai', 'm'] as const;
export type Unit = (typeof UNITS)[number];

/** Đơn vị gốc của mỗi loại và hệ số quy về đơn vị gốc. Chỉ g–kg và ml–l đổi được cho nhau. */
const UNIT_BASE: Record<Unit, { kind: 'mass' | 'volume' | 'count' | 'length'; factor: number }> = {
  g: { kind: 'mass', factor: 1 },
  kg: { kind: 'mass', factor: 1000 },
  ml: { kind: 'volume', factor: 1 },
  l: { kind: 'volume', factor: 1000 },
  cai: { kind: 'count', factor: 1 },
  m: { kind: 'length', factor: 1 },
};

export function isUnit(value: unknown): value is Unit {
  return typeof value === 'string' && (UNITS as readonly string[]).includes(value);
}

/** Các đơn vị dùng được cùng `unit` trong một dòng, theo thứ tự của `UNITS`. */
export function compatibleUnits(unit: Unit): Unit[] {
  return UNITS.filter((other) => UNIT_BASE[other].kind === UNIT_BASE[unit].kind);
}

export type MaterialLineInput = {
  /** Giá mua cả gói, số nguyên đồng. */
  packPrice: number;
  /** Lượng trong gói, có thể có phần thập phân (0,5 kg). */
  packSize: number;
  packUnit: Unit;
  /** Lượng dùng cho một sản phẩm. */
  used: number;
  usedUnit: Unit;
};

export type MaterialLineResult =
  | { lineCost: number; error: null }
  /** `UNIT_MISMATCH`: trộn đơn vị khác loại (g với ml). `EMPTY_PACK`: lượng trong gói bằng 0. */
  | { lineCost: null; error: 'UNIT_MISMATCH' | 'EMPTY_PACK' };

/** Lượng quy về phần nghìn của đơn vị gốc, số nguyên, để phép chia không dính sai số số thực. */
const toMilliBase = (amount: number, unit: Unit) => Math.round(amount * UNIT_BASE[unit].factor * 1000);

/** Chi phí một dòng = giá gói × lượng dùng ÷ lượng trong gói, làm tròn đến 1 đ gần nhất. */
export function calcMaterialLine({ packPrice, packSize, packUnit, used, usedUnit }: MaterialLineInput): MaterialLineResult {
  if (UNIT_BASE[packUnit].kind !== UNIT_BASE[usedUnit].kind) return { lineCost: null, error: 'UNIT_MISMATCH' };
  const pack = toMilliBase(packSize, packUnit);
  if (pack <= 0) return { lineCost: null, error: 'EMPTY_PACK' };
  return { lineCost: roundMoney((packPrice * toMilliBase(used, usedUnit)) / pack), error: null };
}

/** Một mục trong kho: giá và lượng của cả gói. */
export type LibraryItem = { id: string; name: string; packPrice: number; packSize: number; packUnit: Unit };

/** Một dòng của sản phẩm hoặc món. `materialId` trỏ tới mục trong kho. */
export type MaterialLine = {
  materialId: string;
  name: string;
  packPrice: number;
  packSize: number;
  packUnit: Unit;
  used: number;
  usedUnit: Unit;
};

/** Chi phí một dòng; dòng không tính được (không xảy ra với dòng tạo từ tấm nhập) tính là 0. */
export const lineCostOf = (line: MaterialLine) => calcMaterialLine(line).lineCost ?? 0;

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Đọc một dòng đã lưu; dòng hỏng trả `null`. */
export function parseLine(value: unknown): MaterialLine | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.materialId !== 'string' || typeof v.name !== 'string') return null;
  if (!isNumber(v.packPrice) || !isNumber(v.packSize) || !isNumber(v.used) || !isUnit(v.packUnit) || !isUnit(v.usedUnit)) return null;
  return { materialId: v.materialId, name: v.name, packPrice: v.packPrice, packSize: v.packSize, packUnit: v.packUnit, used: v.used, usedUnit: v.usedUnit };
}

/** Đọc danh sách dòng lưu dạng JSON trong bản ghi; dòng hỏng bị bỏ qua. */
export function parseLines(raw: unknown): MaterialLine[] {
  if (typeof raw !== 'string') return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.map(parseLine).filter((line): line is MaterialLine => line !== null) : [];
  } catch {
    return [];
  }
}

export function readLibrary(value: PreferenceValue | undefined): LibraryItem[] {
  if (!Array.isArray(value)) return [];
  const items: LibraryItem[] = [];
  for (const entry of value as readonly PreferenceValue[]) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue;
    const { id, name, packPrice, packSize, packUnit } = entry as Record<string, PreferenceValue>;
    if (typeof id !== 'string' || typeof name !== 'string' || typeof packPrice !== 'number' || typeof packSize !== 'number' || !isUnit(packUnit)) continue;
    items.push({ id, name, packPrice, packSize, packUnit });
  }
  return items;
}

/** Mục trong kho có tên khớp chuỗi đang gõ (bỏ dấu, không phân biệt hoa thường). */
export function searchLibrary<T extends Pick<LibraryItem, 'name'>>(items: readonly T[], query: string): T[] {
  const folded = foldSearchText(query.trim());
  return folded === '' ? [...items] : items.filter((item) => foldSearchText(item.name).includes(folded));
}

const sameName = (a: string, b: string) => foldSearchText(a.trim()) === foldSearchText(b.trim());

type Pack = Pick<LibraryItem, 'packPrice' | 'packSize' | 'packUnit'>;

export const samePack = (a: Pack, b: Pack) => a.packPrice === b.packPrice && a.packSize === b.packSize && a.packUnit === b.packUnit;

export type LibraryUpdate = {
  items: LibraryItem[];
  /** Dòng đã gắn với mục trong kho. */
  line: MaterialLine;
  /** Mục đã có trong kho và giá hoặc gói vừa đổi. */
  changed: LibraryItem | null;
};

/**
 * Ghi dòng vừa nhập vào kho: dòng đã gắn một mục, hoặc trùng tên một mục, thì cập nhật mục đó; còn lại thêm
 * mục mới với mã `newId`.
 */
export function upsertLibrary(items: readonly LibraryItem[], line: MaterialLine, newId: string): LibraryUpdate {
  const existing = items.find((item) => item.id === line.materialId) ?? items.find((item) => sameName(item.name, line.name));
  const item: LibraryItem = { id: existing?.id ?? newId, name: line.name, packPrice: line.packPrice, packSize: line.packSize, packUnit: line.packUnit };
  const next = existing ? items.map((other) => (other.id === existing.id ? item : other)) : [...items, item];
  return { items: next, line: { ...line, materialId: item.id }, changed: existing && !samePack(existing, item) ? item : null };
}

/** Dòng theo giá mới trong kho; giữ lượng dùng, đổi đơn vị dùng khi khác loại với gói mới. */
export function applyItem(line: MaterialLine, item: LibraryItem): MaterialLine {
  const usedUnit = compatibleUnits(item.packUnit).includes(line.usedUnit) ? line.usedUnit : item.packUnit;
  return { ...line, name: item.name, packPrice: item.packPrice, packSize: item.packSize, packUnit: item.packUnit, usedUnit };
}

const UNIT_LABELS: Record<Unit, TranslationKey> = {
  g: 'materials.units.g',
  kg: 'materials.units.kg',
  ml: 'materials.units.ml',
  l: 'materials.units.l',
  cai: 'materials.units.cai',
  m: 'materials.units.m',
};

/** `describeAmount(200, 'g')` → `200 g`; không có lượng thì chỉ tên đơn vị. */
export function describeAmount(amount: number | null, unit: Unit): string {
  const label = t(UNIT_LABELS[unit]);
  return amount === null ? label : `${formatQuantity(amount)} ${label}`;
}
