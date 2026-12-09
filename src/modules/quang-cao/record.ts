// Chuyển trạng thái màn Quảng cáo thành phép tính và bản ghi, và ngược lại. Bản ghi chỉ giữ số đã nhập.
import type { AdsHandoff } from '@/core/handoff';
import { formatMoneyInput, formatRatio, parseDecimalInput, parseMoney, parseMoneyOrZero } from '@/core/money';
import type { RecordHeadline, RecordValue } from '@/core/records';

import { calcQuangCao, type QuangCaoInput, type QuangCaoResult } from './calc';
import { EMPTY_TEXTS, FIELDS, type Field, type QuangCaoTexts } from './schema';

const optionalMoney = (text: string) => parseMoney(text) ?? undefined;

export function toCalcInput(texts: QuangCaoTexts): QuangCaoInput {
  const input: QuangCaoInput = { price: parseMoneyOrZero(texts.price), profitBeforeAds: parseMoneyOrZero(texts.profitBeforeAds) };
  const targetProfit = optionalMoney(texts.targetProfit);
  const runningRoas = parseDecimalInput(texts.runningRoas) ?? undefined;
  const dailyBudget = optionalMoney(texts.dailyBudget);
  if (targetProfit !== undefined) input.targetProfit = targetProfit;
  if (runningRoas !== undefined) input.runningRoas = runningRoas;
  if (dailyBudget !== undefined) input.dailyBudget = dailyBudget;
  return input;
}

export function computeQuangCao(texts: QuangCaoTexts): QuangCaoResult {
  return calcQuangCao(toCalcInput(texts));
}

/** Ô tiền có thể mang số âm khi nhận từ module khác (lãi trước quảng cáo đã lỗ). */
export function moneyText(value: number): string {
  const digits = formatMoneyInput(String(Math.abs(value)));
  return value < 0 ? `-${digits}` : digits;
}

/** Ô giá bán và lãi trước quảng cáo điền sẵn từ Lãi sàn. */
export function textsFromHandoff(handoff: AdsHandoff): QuangCaoTexts {
  return { ...EMPTY_TEXTS, price: moneyText(handoff.price), profitBeforeAds: moneyText(handoff.profitBeforeAds) };
}

/** ROAS lưu dạng số; đọc lại ra chuỗi ô nhập, bỏ số 0 thừa (`4` → `4`, `4.5` → `4,5`). */
const roasText = (value: number) => formatRatio(value).replace(/,?0+$/, '');

export function toRecordInputs(texts: QuangCaoTexts): Record<string, RecordValue> {
  const inputs: Record<string, RecordValue> = {};
  for (const field of Object.values(FIELDS)) {
    const value = field.kind === 'decimal' ? parseDecimalInput(texts[field.key]) : parseMoney(texts[field.key]);
    if (value !== null) inputs[field.key] = value;
  }
  return inputs;
}

export function fromRecordInputs(inputs: Readonly<Record<string, RecordValue>>): QuangCaoTexts {
  const texts = { ...EMPTY_TEXTS };
  for (const field of Object.values(FIELDS)) {
    const value = inputs[field.key];
    if (typeof value !== 'number') continue;
    texts[field.key as Field] = field.kind === 'decimal' ? roasText(value) : moneyText(value);
  }
  return texts;
}

/** Con số chính của bản ghi: chi tối đa mỗi đơn. */
export function headlineOf(result: QuangCaoResult): RecordHeadline {
  return { value: result.maxSpendPerOrder, kind: 'amount' };
}
