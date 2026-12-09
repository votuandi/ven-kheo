// Chuyển trạng thái màn Giá handmade thành phép tính và bản ghi, và ngược lại. Bản ghi chỉ giữ số đã nhập.
import { formatMoney, formatMoneyInput, formatQuantity, formatRateInput, parseDecimalInput, parseMoney, parseRateInput, QUANTITY_INPUT } from '@/core/money';
import { t } from '@/core/i18n';
import type { PreferenceValue } from '@/core/preferences';
import type { RecordDraft, RecordHeadline, RecordValue } from '@/core/records';

import { calcGiaHandmade, calcMaterialLine, isUnit, type GiaHandmadeResult } from './calc';
import { DEFAULT_TEXTS, FIELDS, MODULE_ID, REMEMBERED, type Field, type GiaHandmadeState, type MaterialLine, type Texts } from './schema';

/** Chi phí một dòng; dòng không tính được (không xảy ra với dòng tạo từ tấm nhập) tính là 0. */
export const lineCostOf = (line: MaterialLine) => calcMaterialLine(line).lineCost ?? 0;

function readField(texts: Texts, field: Field): number | null {
  const text = texts[field];
  switch (FIELDS[field].kind) {
    case 'money':
      return parseMoney(text);
    case 'percent':
      return parseRateInput(text);
    case 'quantity':
      return parseDecimalInput(text, QUANTITY_INPUT);
    case 'decimal':
      return parseDecimalInput(text);
  }
}

function writeField(field: Field, value: number): string {
  switch (FIELDS[field].kind) {
    case 'money':
      return formatMoneyInput(String(value));
    case 'percent':
      return formatRateInput(value);
    default:
      return formatQuantity(value);
  }
}

export function computeGiaHandmade({ lines, texts }: GiaHandmadeState): GiaHandmadeResult {
  const read = (field: Field) => readField(texts, field) ?? 0;
  return calcGiaHandmade({
    materials: lines.map(lineCostOf),
    laborMinutes: read('laborMinutes'),
    laborRatePerHour: read('laborRate'),
    overheadRate: read('overhead'),
    wholesaleFactor: read('wholesaleFactor'),
    retailFactor: read('retailFactor'),
  });
}

/** Khóa của danh sách vật tư trong `inputs`; giá trị là JSON vì bản ghi chỉ giữ giá trị phẳng. */
const MATERIALS_KEY = 'materials';

export function toRecordInputs({ lines, texts }: GiaHandmadeState): Record<string, RecordValue> {
  const inputs: Record<string, RecordValue> = { [MATERIALS_KEY]: JSON.stringify(lines) };
  for (const field of Object.values(FIELDS)) {
    const value = readField(texts, field.key);
    if (value !== null) inputs[field.key] = value;
  }
  return inputs;
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Đọc một dòng vật tư đã lưu; dòng hỏng bị bỏ qua. */
export function parseLine(value: unknown): MaterialLine | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.materialId !== 'string' || typeof v.name !== 'string') return null;
  if (!isNumber(v.packPrice) || !isNumber(v.packSize) || !isNumber(v.used) || !isUnit(v.packUnit) || !isUnit(v.usedUnit)) return null;
  return { materialId: v.materialId, name: v.name, packPrice: v.packPrice, packSize: v.packSize, packUnit: v.packUnit, used: v.used, usedUnit: v.usedUnit };
}

export function parseLines(raw: RecordValue | undefined): MaterialLine[] {
  if (typeof raw !== 'string') return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.map(parseLine).filter((line): line is MaterialLine => line !== null) : [];
  } catch {
    return [];
  }
}

export function fromRecordInputs(inputs: Readonly<Record<string, RecordValue>>): GiaHandmadeState {
  const texts: Texts = { ...DEFAULT_TEXTS };
  for (const field of Object.values(FIELDS)) {
    const value = inputs[field.key];
    texts[field.key] = isNumber(value) ? writeField(field.key, value) : DEFAULT_TEXTS[field.key];
  }
  return { lines: parseLines(inputs[MATERIALS_KEY]), texts };
}

/** Con số chính của bản ghi: giá lẻ. */
export function headlineOf(result: GiaHandmadeResult): RecordHeadline {
  return { value: result.retailPrice, kind: 'amount' };
}

export function summarizeRecord(inputs: Readonly<Record<string, RecordValue>>): RecordHeadline {
  return headlineOf(computeGiaHandmade(fromRecordInputs(inputs)));
}

export function draftOf(name: string, state: GiaHandmadeState): RecordDraft {
  const result = computeGiaHandmade(state);
  return {
    moduleId: MODULE_ID,
    name,
    detail: t('modules.gia-handmade.detail', { cost: formatMoney(result.unitCost) }),
    inputs: toRecordInputs(state),
    headline: headlineOf(result),
  };
}

/** Cài đặt nhớ cho sản phẩm sau: số đã nhập của các ô trong `REMEMBERED`. */
export type RememberedSettings = Partial<Record<Field, number>>;

export function readSettings(value: PreferenceValue | undefined): RememberedSettings {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const settings: RememberedSettings = {};
  for (const field of REMEMBERED) {
    const number = (value as Record<string, PreferenceValue>)[field];
    if (isNumber(number)) settings[field] = number;
  }
  return settings;
}

/** Ô của sản phẩm mới: cài đặt đã nhớ, còn lại theo mặc định của story. */
export function textsFromSettings(settings: RememberedSettings): Texts {
  const texts: Texts = { ...DEFAULT_TEXTS };
  for (const field of REMEMBERED) {
    const value = settings[field];
    if (value !== undefined) texts[field] = writeField(field, value);
  }
  return texts;
}

/** Ghi số mới của một ô vào cài đặt nhớ; ô chưa hợp lệ (đang gõ dở, bỏ trống) thì giữ nguyên số cũ. */
export function rememberField(settings: RememberedSettings, texts: Texts, field: Field): RememberedSettings | null {
  if (!REMEMBERED.includes(field)) return null;
  const value = readField(texts, field);
  if (value === null || settings[field] === value) return null;
  return { ...settings, [field]: value };
}
