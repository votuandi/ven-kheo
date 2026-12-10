// Chuyển trạng thái màn Nhập hàng thành phép tính và bản ghi, và ngược lại. Bản ghi chỉ giữ số đã nhập.
import { t } from '@/core/i18n';
import { formatMoney, formatMoneyInput, formatQuantity, formatRateInput, parseDecimalInput, parseMoney, parseRateInput, QUANTITY_INPUT } from '@/core/money';
import type { PreferenceValue } from '@/core/preferences';
import type { RecordDraft, RecordHeadline, RecordValue } from '@/core/records';

import { calcNhapHang, type NhapHangResult } from './calc';
import { DEFAULT_TEXTS, EMPTY_ITEM, EMPTY_STATE, FIELDS, ITEM_FIELDS, MODULE_ID, type FieldKind, type ItemField, type ItemState, type NhapHangState, type Texts } from './schema';

export function readText(text: string, kind: FieldKind): number | null {
  switch (kind) {
    case 'money':
    case 'count':
      return parseMoney(text);
    case 'percent':
      return parseRateInput(text);
    case 'quantity':
      return parseDecimalInput(text, QUANTITY_INPUT);
  }
}

function writeText(value: number, kind: FieldKind): string {
  switch (kind) {
    case 'money':
    case 'count':
      return formatMoneyInput(String(value));
    case 'percent':
      return formatRateInput(value);
    case 'quantity':
      return formatQuantity(value);
  }
}

export const readField = (texts: Texts, field: keyof Texts) => readText(texts[field], FIELDS[field].kind);
export const readItemField = (item: ItemState, field: ItemField) => readText(item.texts[field], ITEM_FIELDS[field].kind);

export function computeNhapHang({ items, texts, allocation }: NhapHangState): NhapHangResult {
  const read = (field: keyof Texts) => readField(texts, field) ?? 0;
  const length = read('length');
  const width = read('width');
  const height = read('height');
  return calcNhapHang({
    items: items.map((item) => ({
      quantity: readItemField(item, 'quantity') ?? 0,
      unitPriceCny: readItemField(item, 'unitPrice') ?? 0,
      weightKg: readItemField(item, 'itemWeight') ?? 0,
    })),
    exchangeRate: read('exchangeRate'),
    buyingFeeRate: read('buyingFee'),
    domesticShippingCny: read('domesticShipping'),
    weightKg: read('weight'),
    dimensionsCm: length > 0 || width > 0 || height > 0 ? { length, width, height } : null,
    volumetricDivisor: read('divisor'),
    shippingPerKg: read('shippingPerKg'),
    otherCosts: read('other'),
    allocation,
  });
}

/** Tỷ giá và đơn giá vận chuyển gần nhất (AC 5). */
export type LastValues = { exchangeRate?: number; shippingPerKg?: number };

export function readLast(value: PreferenceValue | undefined): LastValues {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const record = value as Record<string, PreferenceValue>;
  const pick = (key: string) => {
    const raw = record[key];
    return typeof raw === 'number' && Number.isSafeInteger(raw) && raw > 0 ? raw : undefined;
  };
  const exchangeRate = pick('exchangeRate');
  const shippingPerKg = pick('shippingPerKg');
  return { ...(exchangeRate ? { exchangeRate } : {}), ...(shippingPerKg ? { shippingPerKg } : {}) };
}

/** Lô mới: điền sẵn tỷ giá và đơn giá vận chuyển của lô trước. */
export function newLotState(last: LastValues): NhapHangState {
  return {
    ...EMPTY_STATE,
    texts: {
      ...DEFAULT_TEXTS,
      exchangeRate: last.exchangeRate ? formatMoneyInput(String(last.exchangeRate)) : '',
      shippingPerKg: last.shippingPerKg ? formatMoneyInput(String(last.shippingPerKg)) : '',
    },
  };
}

const ITEMS_KEY = 'items';
const ALLOCATION_KEY = 'allocation';

type StoredItem = { name: string } & Partial<Record<ItemField, number>>;

export function toRecordInputs(state: NhapHangState): Record<string, RecordValue> {
  const items: StoredItem[] = state.items.map((item) => {
    const stored: StoredItem = { name: item.name };
    for (const field of Object.values(ITEM_FIELDS)) {
      const value = readItemField(item, field.key);
      if (value !== null) stored[field.key] = value;
    }
    return stored;
  });
  const inputs: Record<string, RecordValue> = { [ITEMS_KEY]: JSON.stringify(items), [ALLOCATION_KEY]: state.allocation };
  for (const field of Object.values(FIELDS)) {
    const value = readField(state.texts, field.key);
    if (value !== null) inputs[field.key] = value;
  }
  return inputs;
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function parseItems(raw: RecordValue | undefined): ItemState[] {
  if (typeof raw !== 'string') return [EMPTY_ITEM];
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    return [EMPTY_ITEM];
  }
  if (!Array.isArray(list)) return [EMPTY_ITEM];
  const items = list
    .filter((entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null)
    .map((entry): ItemState => {
      const texts = { ...EMPTY_ITEM.texts };
      for (const field of Object.values(ITEM_FIELDS)) {
        const value = entry[field.key];
        if (isNumber(value)) texts[field.key] = writeText(value, field.kind);
      }
      return { name: typeof entry.name === 'string' ? entry.name : '', texts };
    });
  return items.length > 0 ? items : [EMPTY_ITEM];
}

export function fromRecordInputs(inputs: Readonly<Record<string, RecordValue>>): NhapHangState {
  const texts: Texts = { ...DEFAULT_TEXTS };
  for (const field of Object.values(FIELDS)) {
    const value = inputs[field.key];
    // Ô bỏ trống lúc lưu thì để trống, trừ ô có mặc định (hệ số quy đổi).
    texts[field.key] = isNumber(value) ? writeText(value, field.kind) : DEFAULT_TEXTS[field.key];
  }
  return { items: parseItems(inputs[ITEMS_KEY]), texts, allocation: inputs[ALLOCATION_KEY] === 'weight' ? 'weight' : 'value' };
}

/** Con số chính của bản ghi: giá vốn mỗi sản phẩm khi lô một mặt hàng, tổng lô khi nhiều mặt hàng. */
export function headlineOf(result: NhapHangResult): RecordHeadline {
  const only = result.items.length === 1 ? result.items[0] : undefined;
  return { value: only?.unitCost ?? result.total, kind: 'amount' };
}

export function summarizeRecord(inputs: Readonly<Record<string, RecordValue>>): RecordHeadline {
  return headlineOf(computeNhapHang(fromRecordInputs(inputs)));
}

export function draftOf(name: string, state: NhapHangState): RecordDraft {
  const result = computeNhapHang(state);
  const only = result.items.length === 1 ? result.items[0] : undefined;
  return {
    moduleId: MODULE_ID,
    name,
    detail:
      only?.unitCost != null
        ? t('modules.nhap-hang.detail', { cost: formatMoney(only.unitCost) })
        : t('modules.nhap-hang.detailLot', { total: formatMoney(result.total), count: result.items.length }),
    inputs: toRecordInputs(state),
    headline: headlineOf(result),
  };
}
