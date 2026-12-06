// Chuyển trạng thái màn Khuyến mãi thành phép tính và bản ghi, và ngược lại. Bản ghi chỉ giữ số đã nhập.
import type { CostsHandoff } from '@/core/handoff';
import { formatMoneyInput, formatRateInput, parseMoney, parseMoneyOrZero, parseRateInput } from '@/core/money';
import type { RecordValue } from '@/core/records';

import { calcKhuyenMai, type Discount, type DiscountType, type KhuyenMaiResult } from './calc';
import { COST_FIELDS, DEFAULT_DISCOUNT, EMPTY_COSTS, type CostTexts, type DiscountTexts } from './schema';

export type KhuyenMaiState = { costs: CostTexts; type: DiscountType; discount: DiscountTexts };

/** Mức giảm phần trăm nhận cả 100% (AC 7). */
export const DISCOUNT_RATE_OPTIONS = { allowFull: true } as const;

function parseCount(text: string, fallback: number): number {
  const value = Number.parseInt(text, 10);
  return Number.isSafeInteger(value) ? value : fallback;
}

export function toDiscount(type: DiscountType, texts: DiscountTexts): Discount {
  switch (type) {
    case 'percent':
      return { type, value: parseRateInput(texts.percent, DISCOUNT_RATE_OPTIONS) ?? 0 };
    case 'amount':
      return { type, value: parseMoneyOrZero(texts.amount) };
    case 'buyXgetY':
      return { type, x: parseCount(texts.x, 1), y: parseCount(texts.y, 0) };
  }
}

export function computeKhuyenMai({ costs, type, discount }: KhuyenMaiState): KhuyenMaiResult {
  return calcKhuyenMai({
    price: parseMoneyOrZero(costs.price),
    cost: parseMoneyOrZero(costs.cost),
    percentFees: parseRateInput(costs.percentFees) ?? 0,
    fixedFee: parseMoneyOrZero(costs.fixedFee),
    adsPerOrder: parseMoneyOrZero(costs.adsPerOrder),
    packaging: parseMoneyOrZero(costs.packaging),
    discount: toDiscount(type, discount),
  });
}

/** Ô chi phí điền sẵn từ dữ liệu module khác chuyển sang (Lãi sàn, AC 6). */
export function costsFromHandoff(handoff: CostsHandoff): CostTexts {
  return {
    price: formatMoneyInput(String(handoff.price)),
    cost: formatMoneyInput(String(handoff.cost)),
    percentFees: formatRateInput(handoff.percentFees),
    fixedFee: formatMoneyInput(String(handoff.fixedFee)),
    adsPerOrder: formatMoneyInput(String(handoff.adsPerOrder)),
    packaging: formatMoneyInput(String(handoff.packaging)),
  };
}

const TYPE_KEY = 'discountType';
const DISCOUNT_KEYS = { percent: 'discountPercent', amount: 'discountAmount', x: 'buyX', y: 'getY' } as const;

export function toRecordInputs({ costs, type, discount }: KhuyenMaiState): Record<string, RecordValue> {
  const inputs: Record<string, RecordValue> = { [TYPE_KEY]: type };
  for (const field of COST_FIELDS) {
    const text = costs[field.key];
    if (text === '') continue;
    inputs[field.key] = field.kind === 'percent' ? (parseRateInput(text) ?? 0) : parseMoneyOrZero(text);
  }
  const percent = parseRateInput(discount.percent, DISCOUNT_RATE_OPTIONS);
  if (percent !== null) inputs[DISCOUNT_KEYS.percent] = percent;
  const amount = parseMoney(discount.amount);
  if (amount !== null) inputs[DISCOUNT_KEYS.amount] = amount;
  if (discount.x !== '') inputs[DISCOUNT_KEYS.x] = parseCount(discount.x, 1);
  if (discount.y !== '') inputs[DISCOUNT_KEYS.y] = parseCount(discount.y, 0);
  return inputs;
}

const isType = (value: RecordValue | undefined): value is DiscountType =>
  value === 'percent' || value === 'amount' || value === 'buyXgetY';

export function fromRecordInputs(inputs: Readonly<Record<string, RecordValue>>): KhuyenMaiState {
  const costs = { ...EMPTY_COSTS };
  for (const field of COST_FIELDS) {
    const value = inputs[field.key];
    if (typeof value !== 'number') continue;
    costs[field.key] = field.kind === 'percent' ? formatRateInput(value) : formatMoneyInput(String(value));
  }
  const num = (key: string) => (typeof inputs[key] === 'number' ? (inputs[key] as number) : undefined);
  const percent = num(DISCOUNT_KEYS.percent);
  const amount = num(DISCOUNT_KEYS.amount);
  const x = num(DISCOUNT_KEYS.x);
  const y = num(DISCOUNT_KEYS.y);
  const type = inputs[TYPE_KEY];
  return {
    costs,
    type: isType(type) ? type : 'percent',
    discount: {
      percent: percent === undefined ? DEFAULT_DISCOUNT.percent : formatRateInput(percent),
      amount: amount === undefined ? DEFAULT_DISCOUNT.amount : formatMoneyInput(String(amount)),
      x: x === undefined ? DEFAULT_DISCOUNT.x : String(x),
      y: y === undefined ? DEFAULT_DISCOUNT.y : String(y),
    },
  };
}
