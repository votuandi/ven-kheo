// Chuyển trạng thái màn Giá vốn món thành phép tính và bản ghi, và ngược lại. Bản ghi chỉ giữ số đã nhập.
import { t } from '@/core/i18n';
import { isUnit, lineCostOf, parseLines } from '@/core/materials';
import { formatMoney, formatMoneyInput, formatQuantity, formatRateInput, parseDecimalInput, parseMoney, parseRateInput, QUANTITY_INPUT } from '@/core/money';
import type { RecordDraft, RecordHeadline, RecordValue } from '@/core/records';

import { calcGiaVonMon, type GiaVonMonResult } from './calc';
import { DEFAULT_TEXTS, FIELDS, MODULE_ID, type Field, type GiaVonMonState, type Texts } from './schema';

export function readField(texts: Texts, field: Field): number | null {
  const text = texts[field];
  switch (FIELDS[field].kind) {
    case 'money':
      return parseMoney(text);
    case 'percent':
      return parseRateInput(text);
    case 'quantity':
      return parseDecimalInput(text, QUANTITY_INPUT);
  }
}

function writeField(field: Field, value: number): string {
  switch (FIELDS[field].kind) {
    case 'money':
      return formatMoneyInput(String(value));
    case 'percent':
      return formatRateInput(value);
    case 'quantity':
      return formatQuantity(value);
  }
}

export function computeGiaVonMon({ lines, texts, channel }: GiaVonMonState): GiaVonMonResult {
  const read = (field: Field) => readField(texts, field) ?? 0;
  return calcGiaVonMon({
    ingredients: lines.map(lineCostOf),
    wasteRate: read('waste'),
    packaging: read('packaging'),
    price: read('price'),
    channelCommission: channel ? read('commission') : 0,
    targetCostRatio: read('target'),
  });
}

/** Lượng một mẻ khi món làm thành phần; ô trống hoặc 0 thì coi là 1. */
export function yieldOf({ texts }: GiaVonMonState): number {
  const size = readField(texts, 'yieldSize');
  return size === null || size <= 0 ? 1 : size;
}

/** Khóa của danh sách nguyên liệu trong `inputs`; giá trị là JSON vì bản ghi chỉ giữ giá trị phẳng. */
const LINES_KEY = 'ingredients';
const CHANNEL_KEY = 'channel';
const YIELD_UNIT_KEY = 'yieldUnit';

export function toRecordInputs(state: GiaVonMonState): Record<string, RecordValue> {
  const inputs: Record<string, RecordValue> = {
    [LINES_KEY]: JSON.stringify(state.lines),
    [CHANNEL_KEY]: state.channel,
    [YIELD_UNIT_KEY]: state.yieldUnit,
  };
  for (const field of Object.values(FIELDS)) {
    const value = readField(state.texts, field.key);
    if (value !== null) inputs[field.key] = value;
  }
  return inputs;
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

export function fromRecordInputs(inputs: Readonly<Record<string, RecordValue>>): GiaVonMonState {
  const texts: Texts = { ...DEFAULT_TEXTS };
  for (const field of Object.values(FIELDS)) {
    const value = inputs[field.key];
    // Ô bỏ trống lúc lưu thì để trống, trừ ô có mặc định (tỷ lệ mục tiêu, mẻ ra).
    texts[field.key] = isNumber(value) ? writeField(field.key, value) : DEFAULT_TEXTS[field.key];
  }
  const yieldUnit = inputs[YIELD_UNIT_KEY];
  return { lines: parseLines(inputs[LINES_KEY]), texts, channel: inputs[CHANNEL_KEY] === true, yieldUnit: isUnit(yieldUnit) ? yieldUnit : 'cai' };
}

/** Con số chính của bản ghi: giá vốn một phần. */
export function headlineOf(result: GiaVonMonResult): RecordHeadline {
  return { value: result.unitCost, kind: 'amount' };
}

export function summarizeRecord(inputs: Readonly<Record<string, RecordValue>>): RecordHeadline {
  return headlineOf(computeGiaVonMon(fromRecordInputs(inputs)));
}

export function draftOf(name: string, state: GiaVonMonState): RecordDraft {
  const result = computeGiaVonMon(state);
  return {
    moduleId: MODULE_ID,
    name,
    detail: t('modules.gia-von-mon.detail', { cost: formatMoney(result.unitCost) }),
    inputs: toRecordInputs(state),
    headline: headlineOf(result),
  };
}
